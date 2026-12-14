import { Module } from '@nestjs/common';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { BookingConstraints } from './booking-constraints';
import { BookingPolicy } from './booking.policy';
import { BookingRepository } from './booking.repository';
import { BookingsController } from './bookings.controller';
import { BookingsQueryService } from './bookings.query.service';
import { CancelBooking } from './use-cases/cancel-booking.use-case';
import { CreateBooking } from './use-cases/create-booking.use-case';
import { RescheduleBooking } from './use-cases/reschedule-booking.use-case';

@Module({
  imports: [IdempotencyModule],
  controllers: [BookingsController],
  providers: [BookingRepository, BookingConstraints, BookingPolicy, BookingsQueryService, CreateBooking, RescheduleBooking, CancelBooking],
  exports: [BookingRepository],
})
export class BookingsModule {}
