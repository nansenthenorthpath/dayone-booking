import { describe, expect, it } from 'vitest';
import { canCancelAsOwner, checkBookingWindow, isBookingLimitReached } from './booking-rules';
import { ERROR_CODES } from './error-codes';
import { daySlotStarts, type WorkingHours } from './office-time';

const kyiv: WorkingHours = { timezone: 'Europe/Kyiv', startMinute: 8 * 60, endMinute: 20 * 60 };
const now = new Date('2026-03-20T09:00:00Z');
const window = (start: string, end: string) => ({ startAt: new Date(start), endAt: new Date(end) });
const code = (start: string, end: string, hours = kyiv, at = now) => checkBookingWindow(window(start, end), at, hours)?.code ?? null;

describe('checkBookingWindow', () => {
  it('accepts a valid booking inside working hours', () => {
    expect(code('2026-03-23T08:00:00Z', '2026-03-23T09:00:00Z')).toBeNull();
  });

  it('rejects end not after start', () => {
    expect(code('2026-03-23T08:00:00Z', '2026-03-23T08:00:00Z')).toBe(ERROR_CODES.BOOKING_INVALID_INTERVAL);
    expect(code('2026-03-23T09:00:00Z', '2026-03-23T08:00:00Z')).toBe(ERROR_CODES.BOOKING_INVALID_INTERVAL);
  });

  it('rejects times not aligned to 15 minutes', () => {
    expect(code('2026-03-23T08:05:00Z', '2026-03-23T09:00:00Z')).toBe(ERROR_CODES.BOOKING_NOT_ALIGNED);
    expect(code('2026-03-23T08:00:30Z', '2026-03-23T09:00:00Z')).toBe(ERROR_CODES.BOOKING_NOT_ALIGNED);
  });

  it('enforces duration boundaries (15 min .. 4 h)', () => {
    expect(code('2026-03-23T08:00:00Z', '2026-03-23T08:15:00Z')).toBeNull();
    expect(code('2026-03-23T08:00:00Z', '2026-03-23T12:00:00Z')).toBeNull();
    expect(code('2026-03-23T08:00:00Z', '2026-03-23T12:15:00Z')).toBe(ERROR_CODES.BOOKING_INVALID_DURATION);
  });

  it('rejects bookings that start in the past or right now', () => {
    expect(code('2026-03-20T08:45:00Z', '2026-03-20T09:30:00Z')).toBe(ERROR_CODES.BOOKING_IN_PAST);
    expect(code('2026-03-20T09:00:00Z', '2026-03-20T09:30:00Z')).toBe(ERROR_CODES.BOOKING_IN_PAST);
  });

  it('enforces the 30 day horizon on the end of the booking', () => {
    const at = new Date('2026-03-20T00:00:00Z');
    expect(code('2026-04-18T08:00:00Z', '2026-04-18T09:00:00Z', kyiv, at)).toBeNull();
    expect(code('2026-04-18T23:00:00Z', '2026-04-19T00:00:00Z', { ...kyiv, startMinute: 0, endMinute: 1440 }, at)).toBeNull();
    expect(code('2026-04-18T23:30:00Z', '2026-04-19T00:15:00Z', { ...kyiv, startMinute: 0, endMinute: 1440 }, at)).toBe(
      ERROR_CODES.BOOKING_TOO_FAR,
    );
  });

  it('uses the office time zone, not UTC, for working hours', () => {
    expect(code('2026-03-23T05:45:00Z', '2026-03-23T06:15:00Z')).toBe(ERROR_CODES.BOOKING_OUTSIDE_WORKING_HOURS);
    expect(code('2026-03-23T06:00:00Z', '2026-03-23T06:30:00Z')).toBeNull();
    expect(code('2026-03-23T17:45:00Z', '2026-03-23T18:15:00Z')).toBe(ERROR_CODES.BOOKING_OUTSIDE_WORKING_HOURS);
    expect(code('2026-03-23T17:30:00Z', '2026-03-23T18:00:00Z')).toBeNull();
  });

  it('allows a booking that ends exactly at closing time', () => {
    expect(code('2026-03-23T17:00:00Z', '2026-03-23T18:00:00Z')).toBeNull();
  });

  describe('daylight saving time (Europe/Kyiv)', () => {
    const early = new Date('2026-03-01T00:00:00Z');

    it('spring forward 2026-03-29: office is UTC+2 before 03:00 and UTC+3 after', () => {
      expect(code('2026-03-28T06:00:00Z', '2026-03-28T07:00:00Z', kyiv, early)).toBeNull();
      expect(code('2026-03-28T05:00:00Z', '2026-03-28T06:00:00Z', kyiv, early)).toBe(ERROR_CODES.BOOKING_OUTSIDE_WORKING_HOURS);
      expect(code('2026-03-29T05:00:00Z', '2026-03-29T06:00:00Z', kyiv, early)).toBeNull();
      expect(code('2026-03-29T04:00:00Z', '2026-03-29T05:00:00Z', kyiv, early)).toBe(ERROR_CODES.BOOKING_OUTSIDE_WORKING_HOURS);
    });

    it('fall back 2026-10-25: office is UTC+3 before 04:00 and UTC+2 after', () => {
      const at = new Date('2026-10-01T00:00:00Z');
      expect(code('2026-10-24T05:00:00Z', '2026-10-24T06:00:00Z', kyiv, at)).toBeNull();
      expect(code('2026-10-25T06:00:00Z', '2026-10-25T07:00:00Z', kyiv, at)).toBeNull();
      expect(code('2026-10-25T05:00:00Z', '2026-10-25T06:00:00Z', kyiv, at)).toBe(ERROR_CODES.BOOKING_OUTSIDE_WORKING_HOURS);
    });

    it('measures duration in real elapsed time across the transition', () => {
      const overnight: WorkingHours = { timezone: 'Europe/Kyiv', startMinute: 0, endMinute: 1440 };
      expect(code('2026-03-29T00:00:00Z', '2026-03-29T04:00:00Z', overnight, early)).toBeNull();
      expect(code('2026-03-28T22:00:00Z', '2026-03-29T02:00:00Z', overnight, early)).toBeNull();
    });

    it('daySlotStarts produces local wall-clock slots with the right UTC offset', () => {
      const normal = daySlotStarts('2026-03-28', kyiv, 15);
      const shifted = daySlotStarts('2026-03-29', kyiv, 15);
      expect(normal).toHaveLength(48);
      expect(shifted).toHaveLength(48);
      expect(normal[0]?.toISOString()).toBe('2026-03-28T06:00:00.000Z');
      expect(shifted[0]?.toISOString()).toBe('2026-03-29T05:00:00.000Z');
    });
  });
});

describe('canCancelAsOwner', () => {
  it('allows cancelling at least 15 minutes before start', () => {
    expect(canCancelAsOwner(new Date('2026-03-20T09:15:00Z'), now)).toBe(true);
    expect(canCancelAsOwner(new Date('2026-03-20T09:14:59Z'), now)).toBe(false);
  });
});

describe('isBookingLimitReached', () => {
  it('allows up to 3 active upcoming bookings and rejects the 4th', () => {
    expect([0, 1, 2].map(isBookingLimitReached)).toEqual([false, false, false]);
    expect([3, 4].map(isBookingLimitReached)).toEqual([true, true]);
  });
});
