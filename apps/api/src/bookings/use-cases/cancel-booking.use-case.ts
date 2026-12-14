import { Injectable } from '@nestjs/common';
import { AuthUser } from '../../common/decorators/auth.decorators';
import { AppException } from '../../common/errors/app.exception';
import { SlotEventsService } from '../../events/slot-events.service';
import { Clock } from '../../infrastructure/clock/clock';
import { TransactionRunner } from '../../infrastructure/database/transaction-runner';
import { BookingPolicy } from '../booking.policy';
import { toBookingDto } from '../booking.presenter';
import { BookingRepository } from '../booking.repository';
import { BookingDto } from '../dto/booking.dto';

@Injectable()
export class CancelBooking {
  constructor(
    private readonly transactions: TransactionRunner,
    private readonly bookings: BookingRepository,
    private readonly policy: BookingPolicy,
    private readonly events: SlotEventsService,
    private readonly clock: Clock,
  ) {}

  async execute(actor: AuthUser, id: string): Promise<BookingDto> {
    const cancelled = await this.transactions.run(async ({ tx, audit }) => {
      const current = await this.bookings.lockAndLoad(tx, id);
      if (!current) throw AppException.notFound('Booking not found');
      this.policy.assertCanCancel(actor, current, this.clock.now());

      const updated = await this.bookings.markCancelled(tx, id);
      await audit({ type: 'BOOKING_CANCELLED', actorId: actor.id, bookingId: id, reason: this.policy.cancelReason(actor, current) });
      return updated;
    });

    this.events.publish(cancelled.resourceId);
    return toBookingDto(cancelled);
  }
}
