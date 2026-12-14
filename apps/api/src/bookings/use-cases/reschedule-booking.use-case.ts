import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/decorators/auth.decorators';
import { AppException } from '../../common/errors/app.exception';
import { SlotEventsService } from '../../events/slot-events.service';
import { Clock } from '../../infrastructure/clock/clock';
import { lockResourceForBooking, lockUser } from '../../infrastructure/database/row-locks';
import { TransactionRunner } from '../../infrastructure/database/transaction-runner';
import { BookingConstraints } from '../booking-constraints';
import { BookingPolicy } from '../booking.policy';
import { toBookingDto } from '../booking.presenter';
import { BookingRepository } from '../booking.repository';
import { BookingDto, UpdateBookingDto } from '../dto/booking.dto';

@Injectable()
export class RescheduleBooking {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly bookings: BookingRepository,
    private readonly constraints: BookingConstraints,
    private readonly policy: BookingPolicy,
    private readonly events: SlotEventsService,
    private readonly clock: Clock,
  ) {}

  async execute(actor: AuthUser, id: string, dto: UpdateBookingDto): Promise<BookingDto> {
    const lockTargets = await this.resolveLockTargets(id, dto.resourceId);

    const { moved, previousResourceId } = await this.transactions.run(async ({ tx, audit }) => {
      await lockUser(tx, actor.id);
      for (const resourceId of lockTargets.resourceIds) await lockResourceForBooking(tx, resourceId);

      const current = await this.bookings.lockAndLoad(tx, id);
      if (!current) throw AppException.notFound('Booking not found');
      this.policy.assertCanReschedule(actor, current);
      if (current.status !== 'ACTIVE') throw AppException.conflict('BOOKING_NOT_ACTIVE', 'Only active bookings can be moved');
      if (current.resourceId !== lockTargets.currentResourceId) {
        throw AppException.conflict('CONFLICT', 'The booking was modified concurrently');
      }
      if (current.startAt <= this.clock.now()) {
        throw AppException.unprocessable('BOOKING_IN_PAST', 'A booking that has already started cannot be moved');
      }

      const resourceId = dto.resourceId ?? current.resourceId;
      const resource = await this.constraints.requireBookableResource(tx, resourceId);
      const startAt = dto.startAt ?? current.startAt;
      const endAt = dto.endAt ?? current.endAt;
      this.constraints.assertWindow(startAt, endAt, resource);

      const updated = await this.bookings.move(tx, id, { resourceId, startAt, endAt, title: dto.title });
      await audit({ type: 'BOOKING_RESCHEDULED', actorId: actor.id, bookingId: id, from: current, to: updated });
      return { moved: updated, previousResourceId: current.resourceId };
    });

    this.events.publish(previousResourceId);
    if (moved.resourceId !== previousResourceId) this.events.publish(moved.resourceId);
    return toBookingDto(moved);
  }

  // Resource locks must be taken before the booking lock (user -> resources -> booking), so the current
  // resource is read without a lock first and re-checked once the booking row is locked.
  private async resolveLockTargets(id: string, targetResourceId: string | undefined) {
    const currentResourceId = await this.bookings.findResourceId(id);
    if (!currentResourceId) throw AppException.notFound('Booking not found');
    const resourceIds = [...new Set([currentResourceId, targetResourceId ?? currentResourceId])].sort();
    return { currentResourceId, resourceIds };
  }
}
