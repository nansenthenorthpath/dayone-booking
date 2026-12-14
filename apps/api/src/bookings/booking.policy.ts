import { Injectable } from '@nestjs/common';
import { canCancelAsOwner } from '@task-manager/shared';
import { AuthUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';

export interface PolicySubject {
  userId: string;
  startAt: Date;
}

@Injectable()
export class BookingPolicy {
  assertCanCancel(actor: AuthUser, booking: PolicySubject, now: Date): void {
    if (actor.role === 'ADMIN') return;
    if (booking.userId !== actor.id) {
      throw AppException.forbidden('Only the author or an admin can cancel this booking');
    }
    if (!canCancelAsOwner(booking.startAt, now)) {
      throw AppException.unprocessable('BOOKING_CANCEL_TOO_LATE', 'A booking can only be cancelled at least 15 minutes before it starts');
    }
  }

  assertCanReschedule(actor: AuthUser, booking: PolicySubject): void {
    if (booking.userId !== actor.id) {
      throw AppException.forbidden('Only the author can move this booking');
    }
  }
}
