import { BOOKING_RULES } from './constants';
import { ERROR_CODES, type ErrorCode } from './error-codes';
import { isWithinWorkingHours, type WorkingHours } from './office-time';

export interface RuleViolation {
  code: ErrorCode;
  message: string;
}

export interface BookingWindow {
  startAt: Date;
  endAt: Date;
}

export const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

export function checkBookingWindow(window: BookingWindow, now: Date, hours: WorkingHours): RuleViolation | null {
  const { startAt, endAt } = window;
  const startMs = startAt.getTime();
  const endMs = endAt.getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return { code: ERROR_CODES.BOOKING_INVALID_INTERVAL, message: 'End must be after start' };
  }

  const stepMs = BOOKING_RULES.stepMinutes * MINUTE_MS;
  if (startMs % stepMs !== 0 || endMs % stepMs !== 0) {
    return { code: ERROR_CODES.BOOKING_NOT_ALIGNED, message: `Times must be multiples of ${BOOKING_RULES.stepMinutes} minutes` };
  }

  const durationMinutes = (endMs - startMs) / MINUTE_MS;
  if (durationMinutes < BOOKING_RULES.minDurationMinutes || durationMinutes > BOOKING_RULES.maxDurationMinutes) {
    return {
      code: ERROR_CODES.BOOKING_INVALID_DURATION,
      message: `Duration must be between ${BOOKING_RULES.minDurationMinutes} and ${BOOKING_RULES.maxDurationMinutes} minutes`,
    };
  }

  if (startMs <= now.getTime()) {
    return { code: ERROR_CODES.BOOKING_IN_PAST, message: 'Booking must start in the future' };
  }

  if (endMs > now.getTime() + BOOKING_RULES.maxHorizonDays * DAY_MS) {
    return { code: ERROR_CODES.BOOKING_TOO_FAR, message: `Booking cannot be more than ${BOOKING_RULES.maxHorizonDays} days ahead` };
  }

  if (!isWithinWorkingHours(startAt, endAt, hours)) {
    return { code: ERROR_CODES.BOOKING_OUTSIDE_WORKING_HOURS, message: 'Booking must be within the resource working hours' };
  }

  return null;
}

export function isBookingLimitReached(activeUpcomingCount: number): boolean {
  return activeUpcomingCount >= BOOKING_RULES.maxActiveFutureBookings;
}

export function canCancelAsOwner(startAt: Date, now: Date): boolean {
  return startAt.getTime() - now.getTime() >= BOOKING_RULES.cancelCutoffMinutes * MINUTE_MS;
}
