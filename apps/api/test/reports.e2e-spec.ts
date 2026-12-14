import { createAdmin, createResource, createTestApp, registerUser, resetDatabase, Session, TestContext } from './support/test-app';

describe('Utilization report (e2e)', () => {
  let ctx: TestContext;
  let admin: Session;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx);
    admin = await createAdmin(ctx);
  });
  afterAll(() => ctx.close());

  const report = (from: string, to: string) =>
    ctx.http().get('/api/reports/utilization').query({ from, to }).set('Authorization', `Bearer ${admin.accessToken}`);

  it('counts bookings, clips partial overlaps to the period, computes percent and ranks within each type', async () => {
    const user = await registerUser(ctx);
    const busy = await createResource(ctx, admin, { name: 'Busy', timezone: 'UTC', workingHours: { start: '08:00', end: '20:00' } });
    const quiet = await createResource(ctx, admin, { name: 'Quiet', timezone: 'UTC', workingHours: { start: '08:00', end: '20:00' } });
    const desk = await createResource(ctx, admin, {
      name: 'Desk',
      type: 'DESK',
      timezone: 'UTC',
      workingHours: { start: '08:00', end: '20:00' },
    });

    const insert = (resourceId: string, start: string, end: string, status: 'ACTIVE' | 'CANCELLED' = 'ACTIVE') =>
      ctx.prisma.booking.create({
        data: { resourceId, userId: user.userId, startAt: new Date(start), endAt: new Date(end), status, title: 'x' },
      });

    // period: 2030-01-10 00:00Z .. 2030-01-12 00:00Z -> two working days of 12h = 24h available per resource
    await insert(busy.id, '2030-01-10T09:00:00Z', '2030-01-10T11:00:00Z'); // 2h inside
    await insert(busy.id, '2030-01-09T23:00:00Z', '2030-01-10T01:00:00Z'); // 1h inside (starts before the period)
    await insert(busy.id, '2030-01-11T23:00:00Z', '2030-01-12T03:00:00Z'); // 1h inside (ends after the period)
    await insert(busy.id, '2030-01-11T12:00:00Z', '2030-01-11T13:00:00Z', 'CANCELLED'); // ignored
    await insert(quiet.id, '2030-01-10T09:00:00Z', '2030-01-10T10:00:00Z'); // 1h
    await insert(desk.id, '2030-01-10T09:00:00Z', '2030-01-10T10:00:00Z'); // other type, rank restarts

    const res = await report('2030-01-10T00:00:00Z', '2030-01-12T00:00:00Z').expect(200);
    const byName = Object.fromEntries(res.body.map((r: { name: string }) => [r.name, r]));

    expect(byName.Busy).toMatchObject({ bookingCount: 3, bookedHours: 4, availableHours: 24, utilizationPercent: 16.67, rankInType: 1 });
    expect(byName.Quiet).toMatchObject({ bookingCount: 1, bookedHours: 1, availableHours: 24, rankInType: 2 });
    expect(byName.Desk).toMatchObject({ bookingCount: 1, rankInType: 1, type: 'DESK' });
  });

  it('ranks by utilization percent, not by booked hours', async () => {
    const user = await registerUser(ctx);
    const long = await createResource(ctx, admin, { name: 'Long', timezone: 'UTC', workingHours: { start: '08:00', end: '20:00' } });
    const short = await createResource(ctx, admin, { name: 'Short', timezone: 'UTC', workingHours: { start: '08:00', end: '12:00' } });
    const insert = (resourceId: string, start: string, end: string) =>
      ctx.prisma.booking.create({
        data: { resourceId, userId: user.userId, startAt: new Date(start), endAt: new Date(end), title: 'x' },
      });
    await insert(long.id, '2030-01-10T08:00:00Z', '2030-01-10T12:00:00Z');
    await insert(short.id, '2030-01-10T08:00:00Z', '2030-01-10T10:00:00Z');

    const res = await report('2030-01-10T00:00:00Z', '2030-01-11T00:00:00Z').expect(200);
    const byName = Object.fromEntries(res.body.map((r: { name: string }) => [r.name, r]));

    expect(byName.Long).toMatchObject({ bookedHours: 4, utilizationPercent: 33.33, rankInType: 2 });
    expect(byName.Short).toMatchObject({ bookedHours: 2, utilizationPercent: 50, rankInType: 1 });
  });

  it('computes available hours per office-local day across a DST change', async () => {
    await createResource(ctx, admin, { name: 'Kyiv', timezone: 'Europe/Kyiv', workingHours: { start: '00:00', end: '24:00' } });
    // 2026-03-29 has only 23 hours in Kyiv (clocks jump 03:00 -> 04:00)
    const res = await report('2026-03-28T22:00:00Z', '2026-03-29T21:00:00Z').expect(200);
    expect(res.body[0].availableHours).toBe(23);
  });

  it('validates the period', async () => {
    await report('2030-02-01T00:00:00Z', '2030-01-01T00:00:00Z').expect(400);
    await report('nope', '2030-01-01T00:00:00Z').expect(400);
  });
});
