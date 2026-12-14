import { AppException } from '../common/errors/app.exception';
import { BookingPolicy } from './booking.policy';

describe('BookingPolicy', () => {
  const policy = new BookingPolicy();
  const now = new Date('2030-01-10T10:00:00Z');
  const owner = { id: 'u1', email: 'o@x.io', role: 'USER' as const };
  const stranger = { id: 'u2', email: 's@x.io', role: 'USER' as const };
  const admin = { id: 'a1', email: 'a@x.io', role: 'ADMIN' as const };
  const booking = (startAt: string, status: 'ACTIVE' | 'CANCELLED' = 'ACTIVE') => ({ userId: 'u1', startAt: new Date(startAt), status });
  const codeOf = (fn: () => void) => {
    try {
      fn();
    } catch (error) {
      return (error as AppException).code;
    }
    return null;
  };

  it('lets the owner cancel at least 15 minutes before the start', () => {
    expect(codeOf(() => policy.assertCanCancel(owner, booking('2030-01-10T10:15:00Z'), now))).toBeNull();
  });

  it('rejects the owner inside the 15 minute window', () => {
    expect(codeOf(() => policy.assertCanCancel(owner, booking('2030-01-10T10:14:59Z'), now))).toBe('BOOKING_CANCEL_TOO_LATE');
  });

  it('lets an admin cancel at any time, even after the start', () => {
    expect(codeOf(() => policy.assertCanCancel(admin, booking('2030-01-10T09:00:00Z'), now))).toBeNull();
  });

  it('reports an already cancelled booking as a conflict before checking the cutoff', () => {
    expect(codeOf(() => policy.assertCanCancel(owner, booking('2030-01-10T09:00:00Z', 'CANCELLED'), now))).toBe('BOOKING_NOT_ACTIVE');
    expect(codeOf(() => policy.assertCanCancel(admin, booking('2030-01-10T09:00:00Z', 'CANCELLED'), now))).toBe('BOOKING_NOT_ACTIVE');
  });

  it('does not reveal the state of a booking to other users', () => {
    expect(codeOf(() => policy.assertCanCancel(stranger, booking('2030-01-11T10:00:00Z', 'CANCELLED'), now))).toBe('FORBIDDEN');
  });

  it('forbids other users', () => {
    expect(codeOf(() => policy.assertCanCancel(stranger, booking('2030-01-11T10:00:00Z'), now))).toBe('FORBIDDEN');
  });

  it('only the owner may reschedule', () => {
    expect(codeOf(() => policy.assertCanReschedule(owner, booking('2030-01-11T10:00:00Z')))).toBeNull();
    expect(codeOf(() => policy.assertCanReschedule(admin, booking('2030-01-11T10:00:00Z')))).toBe('FORBIDDEN');
  });

  it('records why a booking was cancelled', () => {
    expect(policy.cancelReason(owner, booking('2030-01-11T10:00:00Z'))).toBe('OWNER');
    expect(policy.cancelReason(admin, booking('2030-01-11T10:00:00Z'))).toBe('ADMIN');
    expect(policy.cancelReason(admin, { userId: 'a1' })).toBe('OWNER');
  });
});
