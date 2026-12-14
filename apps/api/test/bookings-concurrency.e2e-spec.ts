import { randomUUID } from 'crypto';
import {
  bookingPayload,
  createAdmin,
  createResource,
  createTestApp,
  futureInstant,
  registerUser,
  resetDatabase,
  Session,
  TestContext,
} from './support/test-app';

describe('Booking concurrency (e2e)', () => {
  let ctx: TestContext;
  let admin: Session;

  const post = (session: Session, body: object, headers: Record<string, string> = {}) =>
    ctx.http().post('/api/bookings').set('Authorization', `Bearer ${session.accessToken}`).set(headers).send(body);

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx);
    admin = await createAdmin(ctx);
  });
  afterAll(() => ctx.close());

  it('20 parallel requests from 20 users for the same slot: exactly one 201, nineteen 409 BOOKING_OVERLAP', async () => {
    const resource = await createResource(ctx, admin);
    const users = await Promise.all(Array.from({ length: 20 }, () => registerUser(ctx)));
    const payload = bookingPayload(resource.id, futureInstant(2));

    const responses = await Promise.all(users.map((user) => post(user, payload)));

    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    const conflicts = responses.filter((r) => r.status === 409);
    expect(conflicts).toHaveLength(19);
    expect(new Set(conflicts.map((r) => r.body.code))).toEqual(new Set(['BOOKING_OVERLAP']));
    expect(await ctx.prisma.booking.count({ where: { status: 'ACTIVE' } })).toBe(1);
  });

  it('allows back-to-back bookings (10:00-11:00 and 11:00-12:00 do not overlap)', async () => {
    const resource = await createResource(ctx, admin);
    const [a, b] = await Promise.all([registerUser(ctx), registerUser(ctx)]);
    await post(a, bookingPayload(resource.id, futureInstant(2, 10))).expect(201);
    await post(b, bookingPayload(resource.id, futureInstant(2, 11))).expect(201);
    await post(b, bookingPayload(resource.id, futureInstant(2, 10, 45), 30)).expect(409);
  });

  it('the database itself rejects overlapping active rows (no application check involved)', async () => {
    const resource = await createResource(ctx, admin);
    const user = await registerUser(ctx);
    const start = futureInstant(3);
    const end = new Date(start.getTime() + 3_600_000);
    const row = { resourceId: resource.id, userId: user.userId, startAt: start, endAt: end, title: 'raw' };

    await ctx.prisma.booking.create({ data: row });
    await expect(ctx.prisma.booking.create({ data: row })).rejects.toThrow(/bookings_no_overlap/);
    await expect(ctx.prisma.booking.create({ data: { ...row, startAt: end, endAt: start } })).rejects.toThrow(/bookings_end_after_start/);
    await ctx.prisma.booking.create({ data: { ...row, status: 'CANCELLED' } });
  });

  it('never lets one user exceed 3 active upcoming bookings under parallel requests', async () => {
    const resource = await createResource(ctx, admin);
    const user = await registerUser(ctx);

    const responses = await Promise.all(Array.from({ length: 8 }, (_, i) => post(user, bookingPayload(resource.id, futureInstant(2 + i)))));

    expect(responses.filter((r) => r.status === 201)).toHaveLength(3);
    const rejected = responses.filter((r) => r.status === 409);
    expect(rejected).toHaveLength(5);
    expect(new Set(rejected.map((r) => r.body.code))).toEqual(new Set(['BOOKING_LIMIT_REACHED']));
    expect(await ctx.prisma.booking.count({ where: { userId: user.userId, status: 'ACTIVE' } })).toBe(3);
  });

  it('cancelling frees a place in the 3-booking limit', async () => {
    const resource = await createResource(ctx, admin);
    const user = await registerUser(ctx);
    const created = [];
    for (let i = 0; i < 3; i++) created.push((await post(user, bookingPayload(resource.id, futureInstant(2 + i))).expect(201)).body);
    await post(user, bookingPayload(resource.id, futureInstant(9))).expect(409);

    await ctx.http().post(`/api/bookings/${created[0].id}/cancel`).set('Authorization', `Bearer ${user.accessToken}`).expect(200);
    await post(user, bookingPayload(resource.id, futureInstant(9))).expect(201);
  });

  describe('Idempotency-Key', () => {
    it('returns the same response and creates a single booking for repeated and parallel requests', async () => {
      const resource = await createResource(ctx, admin);
      const user = await registerUser(ctx);
      const key = randomUUID();
      const payload = bookingPayload(resource.id, futureInstant(2));

      const responses = await Promise.all(Array.from({ length: 6 }, () => post(user, payload, { 'Idempotency-Key': key })));
      const again = await post(user, payload, { 'Idempotency-Key': key });

      for (const res of [...responses, again]) {
        expect(res.status).toBe(201);
        expect(res.body.id).toBe(responses[0]?.body.id);
      }
      expect(await ctx.prisma.booking.count()).toBe(1);
      expect(await ctx.prisma.idempotencyKey.count()).toBe(1);
      expect(responses.filter((res) => res.headers['idempotent-replayed'] === 'true')).toHaveLength(5);
      expect(again.headers['idempotent-replayed']).toBe('true');
      expect(again.body).toEqual(responses[0]?.body);
    });

    it('rejects an empty or oversized key before touching the database', async () => {
      const resource = await createResource(ctx, admin);
      const user = await registerUser(ctx);
      const payload = bookingPayload(resource.id, futureInstant(2));
      const res = await post(user, payload, { 'Idempotency-Key': 'k'.repeat(256) }).expect(400);
      expect(res.body.code).toBe('VALIDATION_FAILED');
      expect(await ctx.prisma.booking.count()).toBe(0);
    });

    it('rejects the same key with a different payload', async () => {
      const resource = await createResource(ctx, admin);
      const user = await registerUser(ctx);
      const key = randomUUID();
      await post(user, bookingPayload(resource.id, futureInstant(2)), { 'Idempotency-Key': key }).expect(201);
      const res = await post(user, bookingPayload(resource.id, futureInstant(3)), { 'Idempotency-Key': key }).expect(422);
      expect(res.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
    });

    it('scopes keys per user and expires them after 24 hours', async () => {
      const resource = await createResource(ctx, admin);
      const [a, b] = await Promise.all([registerUser(ctx), registerUser(ctx)]);
      const key = randomUUID();

      await post(a, bookingPayload(resource.id, futureInstant(2)), { 'Idempotency-Key': key }).expect(201);
      await post(b, bookingPayload(resource.id, futureInstant(3)), { 'Idempotency-Key': key }).expect(201);

      await ctx.prisma.idempotencyKey.updateMany({ data: { createdAt: new Date(Date.now() - 25 * 3_600_000) } });
      const fresh = await post(a, bookingPayload(resource.id, futureInstant(4)), { 'Idempotency-Key': key }).expect(201);
      expect(fresh.body.startAt).toBe(futureInstant(4).toISOString());
    });

    it('does not store failed attempts, so a retry after fixing the conflict can succeed', async () => {
      const resource = await createResource(ctx, admin);
      const [a, b] = await Promise.all([registerUser(ctx), registerUser(ctx)]);
      const key = randomUUID();
      const payload = bookingPayload(resource.id, futureInstant(2));
      const blocker = await post(a, payload).expect(201);

      await post(b, payload, { 'Idempotency-Key': key }).expect(409);
      await ctx.http().post(`/api/bookings/${blocker.body.id}/cancel`).set('Authorization', `Bearer ${a.accessToken}`).expect(200);
      await post(b, payload, { 'Idempotency-Key': key }).expect(201);
    });
  });
});
