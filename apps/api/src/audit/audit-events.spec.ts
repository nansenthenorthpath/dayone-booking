import { toAuditEntry } from './audit-events';

describe('toAuditEntry', () => {
  const booking = { resourceId: 'r1', startAt: new Date('2030-01-10T09:00:00Z'), endAt: new Date('2030-01-10T10:00:00Z') };

  it('stores booking intervals as ISO strings', () => {
    expect(toAuditEntry({ type: 'BOOKING_CREATED', actorId: 'u1', bookingId: 'b1', booking })).toEqual({
      actorId: 'u1',
      action: 'BOOKING_CREATED',
      entity: 'Booking',
      entityId: 'b1',
      payload: { resourceId: 'r1', startAt: '2030-01-10T09:00:00.000Z', endAt: '2030-01-10T10:00:00.000Z' },
    });
  });

  it('keeps both ends of a reschedule', () => {
    const to = { ...booking, resourceId: 'r2' };
    const entry = toAuditEntry({ type: 'BOOKING_RESCHEDULED', actorId: 'u1', bookingId: 'b1', from: booking, to });
    expect(entry.payload).toMatchObject({ from: { resourceId: 'r1' }, to: { resourceId: 'r2' } });
  });

  it('drops unchanged resource fields and lists cancelled bookings on deactivation', () => {
    const entry = toAuditEntry({
      type: 'RESOURCE_DEACTIVATED',
      actorId: 'a1',
      resourceId: 'r1',
      changes: { isActive: false, name: undefined },
      cancelledBookingIds: ['b1', 'b2'],
    });
    expect(entry).toMatchObject({ entity: 'Resource', payload: { changes: { isActive: false }, cancelledBookingIds: ['b1', 'b2'] } });
    expect(entry.payload.changes).not.toHaveProperty('name');
  });

  it('attributes a registration to the new user', () => {
    expect(toAuditEntry({ type: 'USER_REGISTERED', userId: 'u9' })).toMatchObject({ actorId: 'u9', entity: 'User', entityId: 'u9' });
  });
});
