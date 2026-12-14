import { describe, expect, it } from 'vitest';
import { bookingStatus } from './labels';

describe('bookingStatus', () => {
  const now = new Date('2030-01-10T10:00:00Z').getTime();
  const booking = (startAt: string, endAt: string, status: 'ACTIVE' | 'CANCELLED' = 'ACTIVE') => ({ startAt, endAt, status });

  it('labels bookings by what they mean to the user', () => {
    expect(bookingStatus(booking('2030-01-10T11:00:00Z', '2030-01-10T12:00:00Z'), now).label).toBe('Upcoming');
    expect(bookingStatus(booking('2030-01-10T09:30:00Z', '2030-01-10T10:30:00Z'), now).label).toBe('In progress');
    expect(bookingStatus(booking('2030-01-10T08:00:00Z', '2030-01-10T09:00:00Z'), now).label).toBe('Past');
    expect(bookingStatus(booking('2030-01-10T11:00:00Z', '2030-01-10T12:00:00Z', 'CANCELLED'), now).label).toBe('Cancelled');
    expect(bookingStatus(booking('2030-01-10T11:00:00Z', '2030-01-10T12:00:00Z'), now, true).label).toBe('Saving…');
  });
});
