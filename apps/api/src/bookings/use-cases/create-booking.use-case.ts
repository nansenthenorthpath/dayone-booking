import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/decorators/auth.decorators';
import { SlotEventsService } from '../../events/slot-events.service';
import { IdempotencyService } from '../../idempotency/idempotency.service';
import { IdempotentResult } from '../../idempotency/idempotent.decorator';
import { lockResourceForBooking, lockUser } from '../../infrastructure/database/row-locks';
import { TransactionRunner } from '../../infrastructure/database/transaction-runner';
import { BookingConstraints } from '../booking-constraints';
import { BookingJson, bookingJsonSchema, toBookingJson } from '../booking.presenter';
import { BookingRepository } from '../booking.repository';
import { CreateBookingDto } from '../dto/booking.dto';

@Injectable()
export class CreateBooking {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly bookings: BookingRepository,
    private readonly constraints: BookingConstraints,
    private readonly idempotency: IdempotencyService,
    private readonly events: SlotEventsService,
  ) {}

  async execute(actor: AuthUser, dto: CreateBookingDto, idempotencyKey?: string): Promise<IdempotentResult<BookingJson>> {
    const requestHash = IdempotencyService.hashRequest({
      resourceId: dto.resourceId,
      startAt: dto.startAt.getTime(),
      endAt: dto.endAt.getTime(),
      title: dto.title,
    });

    const outcome = await this.transactions.run(async ({ tx, audit }): Promise<IdempotentResult<BookingJson>> => {
      await lockUser(tx, actor.id);

      if (idempotencyKey) {
        const replay = await this.idempotency.findReplay(tx, actor.id, idempotencyKey, requestHash, bookingJsonSchema);
        if (replay) return { body: replay, replayed: true };
      }

      await lockResourceForBooking(tx, dto.resourceId);
      const resource = await this.constraints.requireBookableResource(tx, dto.resourceId);
      this.constraints.assertWindow(dto.startAt, dto.endAt, resource);
      await this.constraints.assertUnderLimit(tx, actor.id);

      const booking = await this.bookings.create(tx, {
        resourceId: dto.resourceId,
        userId: actor.id,
        startAt: dto.startAt,
        endAt: dto.endAt,
        title: dto.title,
      });
      await audit({ type: 'BOOKING_CREATED', actorId: actor.id, bookingId: booking.id, booking });

      const body = toBookingJson(booking);
      if (idempotencyKey) await this.idempotency.store(tx, actor.id, idempotencyKey, requestHash, body);
      return { body, replayed: false };
    });

    if (!outcome.replayed) this.events.publish(dto.resourceId);
    return outcome;
  }
}
