import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { BookingPolicy } from './booking.policy';
import { BookingsController } from './bookings.controller';
import { BookingsQueryService } from './bookings.query.service';
import { BookingsService } from './bookings.service';

@Module({
  imports: [AuditModule, IdempotencyModule],
  controllers: [BookingsController],
  providers: [BookingsService, BookingsQueryService, BookingPolicy],
})
export class BookingsModule {}
