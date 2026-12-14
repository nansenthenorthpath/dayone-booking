import { Injectable } from '@nestjs/common';
import { BookingStatus, canCancelAsOwner } from '@task-manager/shared';
import { AuthUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';

export interface PolicySubject {
  userId: string;
  startAt: Date;
  status: BookingStatus;
}

@Injectable()
export class BookingPolicy {
  assertCanCancel(actor: AuthUser, booking: PolicySubject, now: Date): void {
    const isAdmin = actor.role === 'ADMIN';
    if (!isAdmin && booking.userId !== actor.id) {
      throw AppException.forbidden('Only the author or an admin can cancel this booking');
    }
    if (booking.status !== 'ACTIVE') throw AppException.conflict('BOOKING_NOT_ACTIVE', 'The booking is already cancelled');
    if (!isAdmin && !canCancelAsOwner(booking.startAt, now)) {
      throw AppException.unprocessable('BOOKING_CANCEL_TOO_LATE', 'A booking can only be cancelled at least 15 minutes before it starts');
    }
  }

  assertCanReschedule(actor: AuthUser, booking: PolicySubject): void {
    if (booking.userId !== actor.id) {
      throw AppException.forbidden('Only the author can move this booking');
    }
  }
}
