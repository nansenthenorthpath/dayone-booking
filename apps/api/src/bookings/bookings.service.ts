import { Injectable } from '@nestjs/common';
import { Resource } from '@prisma/client';
import { BOOKING_RULES, checkBookingWindow, isBookingLimitReached, WorkingHours } from '@task-manager/shared';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';
import { SlotEventsService } from '../events/slot-events.service';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { Clock } from '../infrastructure/clock/clock';
import { PrismaService, Tx } from '../infrastructure/database/prisma.service';
import { lockBooking, lockResourceForBooking, lockUser } from '../infrastructure/database/row-locks';
import { BookingPolicy } from './booking.policy';
import { bookingInclude, toBookingDto } from './booking.presenter';
import { BookingDto, CreateBookingDto, UpdateBookingDto } from './dto/booking.dto';

export interface CreatedBooking {
  body: BookingDto;
  replayed: boolean;
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly policy: BookingPolicy,
    private readonly idempotency: IdempotencyService,
    private readonly events: SlotEventsService,
    private readonly clock: Clock,
  ) {}

  async create(actor: AuthUser, dto: CreateBookingDto, idempotencyKey?: string): Promise<CreatedBooking> {
    const requestHash = IdempotencyService.hashRequest({
      resourceId: dto.resourceId,
      startAt: dto.startAt.getTime(),
      endAt: dto.endAt.getTime(),
      title: dto.title,
    });

    const outcome = await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, actor.id);

      if (idempotencyKey) {
        const replay = await this.idempotency.findReplay<BookingDto>(tx, actor.id, idempotencyKey, requestHash);
        if (replay) return { body: replay, replayed: true };
      }

      await lockResourceForBooking(tx, dto.resourceId);
      const resource = await this.requireBookableResource(tx, dto.resourceId);
      this.assertValidWindow(dto.startAt, dto.endAt, resource);
      await this.assertUnderLimit(tx, actor.id);

      const booking = await tx.booking.create({
        data: { resourceId: dto.resourceId, userId: actor.id, startAt: dto.startAt, endAt: dto.endAt, title: dto.title },
        include: bookingInclude,
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'BOOKING_CREATED',
        entity: 'Booking',
        entityId: booking.id,
        payload: { resourceId: booking.resourceId, startAt: booking.startAt.toISOString(), endAt: booking.endAt.toISOString() },
      });

      const body = toBookingDto(booking);
      if (idempotencyKey) await this.idempotency.store(tx, actor.id, idempotencyKey, requestHash, body);
      return { body, replayed: false };
    });

    if (!outcome.replayed) this.events.publish(dto.resourceId);
    return outcome;
  }

  async reschedule(actor: AuthUser, id: string, dto: UpdateBookingDto): Promise<BookingDto> {
    const preview = await this.prisma.booking.findUnique({ where: { id }, select: { resourceId: true } });
    if (!preview) throw AppException.notFound('Booking not found');
    const targetResourceId = dto.resourceId ?? preview.resourceId;

    const { booking, previousResourceId } = await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, actor.id);
      for (const resourceId of [...new Set([preview.resourceId, targetResourceId])].sort()) {
        await lockResourceForBooking(tx, resourceId);
      }
      await lockBooking(tx, id);

      const current = await tx.booking.findUnique({ where: { id }, include: bookingInclude });
      if (!current) throw AppException.notFound('Booking not found');
      this.policy.assertCanReschedule(actor, current);
      if (current.status !== 'ACTIVE') throw AppException.conflict('BOOKING_NOT_ACTIVE', 'Only active bookings can be moved');
      if (current.resourceId !== preview.resourceId) throw AppException.conflict('CONFLICT', 'The booking was modified concurrently');
      if (current.startAt <= this.clock.now()) {
        throw AppException.unprocessable('BOOKING_IN_PAST', 'A booking that has already started cannot be moved');
      }

      const resource = await this.requireBookableResource(tx, targetResourceId);
      const startAt = dto.startAt ?? current.startAt;
      const endAt = dto.endAt ?? current.endAt;
      this.assertValidWindow(startAt, endAt, resource);

      const moved = await tx.booking.update({
        where: { id },
        data: { resourceId: targetResourceId, startAt, endAt, title: dto.title },
        include: bookingInclude,
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'BOOKING_RESCHEDULED',
        entity: 'Booking',
        entityId: id,
        payload: {
          from: { resourceId: current.resourceId, startAt: current.startAt.toISOString(), endAt: current.endAt.toISOString() },
          to: { resourceId: moved.resourceId, startAt: moved.startAt.toISOString(), endAt: moved.endAt.toISOString() },
        },
      });
      return { booking: moved, previousResourceId: current.resourceId };
    });

    this.events.publish(previousResourceId);
    if (booking.resourceId !== previousResourceId) this.events.publish(booking.resourceId);
    return toBookingDto(booking);
  }

  async cancel(actor: AuthUser, id: string): Promise<BookingDto> {
    const cancelled = await this.prisma.$transaction(async (tx) => {
      await lockBooking(tx, id);
      const current = await tx.booking.findUnique({ where: { id }, include: bookingInclude });
      if (!current) throw AppException.notFound('Booking not found');

      this.policy.assertCanCancel(actor, current, this.clock.now());
      if (current.status !== 'ACTIVE') throw AppException.conflict('BOOKING_NOT_ACTIVE', 'The booking is already cancelled');

      const updated = await tx.booking.update({ where: { id }, data: { status: 'CANCELLED' }, include: bookingInclude });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'BOOKING_CANCELLED',
        entity: 'Booking',
        entityId: id,
        payload: { reason: actor.role === 'ADMIN' && current.userId !== actor.id ? 'ADMIN' : 'OWNER' },
      });
      return updated;
    });

    this.events.publish(cancelled.resourceId);
    return toBookingDto(cancelled);
  }

  private async requireBookableResource(tx: Tx, resourceId: string): Promise<Resource> {
    const resource = await tx.resource.findUnique({ where: { id: resourceId } });
    if (!resource) throw AppException.notFound('Resource not found');
    if (!resource.isActive) throw AppException.unprocessable('RESOURCE_INACTIVE', 'The resource is not available for booking');
    return resource;
  }

  private assertValidWindow(startAt: Date, endAt: Date, resource: Resource): void {
    const hours: WorkingHours = { timezone: resource.timezone, startMinute: resource.workStartMinute, endMinute: resource.workEndMinute };
    const violation = checkBookingWindow({ startAt, endAt }, this.clock.now(), hours);
    if (violation) throw AppException.unprocessable(violation.code, violation.message);
  }

  private async assertUnderLimit(tx: Tx, userId: string): Promise<void> {
    const active = await tx.booking.count({ where: { userId, status: 'ACTIVE', startAt: { gt: this.clock.now() } } });
    if (isBookingLimitReached(active)) {
      throw AppException.conflict(
        'BOOKING_LIMIT_REACHED',
        `You can have at most ${BOOKING_RULES.maxActiveFutureBookings} active upcoming bookings`,
      );
    }
  }
}
