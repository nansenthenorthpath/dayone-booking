import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { BookingPolicy } from './booking.policy';
import { BookingsController } from './bookings.controller';
import { BookingsQueryService } from './bookings.query.service';
import { BookingsService } from './bookings.service';
import { IdempotencyService } from './idempotency.service';

@Module({
  imports: [AuditModule],
  controllers: [BookingsController],
  providers: [BookingsService, BookingsQueryService, BookingPolicy, IdempotencyService],
})
export class BookingsModule {}
