import { Prisma } from '@prisma/client';
import { mapDatabaseError } from './db-error.mapper';

const known = (code: string, meta?: Record<string, unknown>, message = 'db error') =>
  new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: 'test', meta });

describe('mapDatabaseError', () => {
  it('maps an exclusion violation to 409 BOOKING_OVERLAP', () => {
    const mapped = mapDatabaseError(
      known('P2010', { code: '23P01', message: 'conflicting key value violates exclusion constraint "bookings_no_overlap"' }),
    );
    expect(mapped?.getStatus()).toBe(409);
    expect(mapped?.code).toBe('BOOKING_OVERLAP');
  });

  it('recognises the overlap constraint by name when no SQLSTATE is exposed', () => {
    const error = new Prisma.PrismaClientUnknownRequestError('violates exclusion constraint "bookings_no_overlap"', {
      clientVersion: 'test',
    });
    expect(mapDatabaseError(error)?.code).toBe('BOOKING_OVERLAP');
  });

  it.each([
    ['unique violation', known('P2002'), 409],
    ['raw unique violation', known('P2010', { code: '23505' }), 409],
    ['foreign key violation', known('P2003'), 409],
    ['check violation', known('P2010', { code: '23514' }), 409],
    ['record not found', known('P2025'), 404],
  ])('maps %s to %i', (_name, error, status) => {
    expect(mapDatabaseError(error)?.getStatus()).toBe(status);
  });

  it('ignores unrelated errors so they surface as 500s', () => {
    expect(mapDatabaseError(new Error('boom'))).toBeNull();
  });
});
