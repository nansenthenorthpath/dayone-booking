import { Injectable } from '@nestjs/common';
import { Resource } from '@prisma/client';
import { BOOKING_RULES, checkBookingWindow, isBookingLimitReached } from '@task-manager/shared';
import { AppException } from '../common/errors/app.exception';
import { Clock } from '../infrastructure/clock/clock';
import { Tx } from '../infrastructure/database/prisma.service';
import { BookingRepository } from './booking.repository';

@Injectable()
export class BookingConstraints {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly clock: Clock,
  ) {}

  async requireBookableResource(tx: Tx, resourceId: string): Promise<Resource> {
    const resource = await tx.resource.findUnique({ where: { id: resourceId } });
    if (!resource) throw AppException.notFound('Resource not found');
    if (!resource.isActive) throw AppException.unprocessable('RESOURCE_INACTIVE', 'The resource is not available for booking');
    return resource;
  }

  assertWindow(startAt: Date, endAt: Date, resource: Resource): void {
    const hours = { timezone: resource.timezone, startMinute: resource.workStartMinute, endMinute: resource.workEndMinute };
    const violation = checkBookingWindow({ startAt, endAt }, this.clock.now(), hours);
    if (violation) throw AppException.unprocessable(violation.code, violation.message);
  }

  async assertUnderLimit(tx: Tx, userId: string): Promise<void> {
    const active = await this.bookings.countActiveUpcoming(tx, userId, this.clock.now());
    if (isBookingLimitReached(active)) {
      throw AppException.conflict(
        'BOOKING_LIMIT_REACHED',
        `You can have at most ${BOOKING_RULES.maxActiveFutureBookings} active upcoming bookings`,
      );
    }
  }
}
