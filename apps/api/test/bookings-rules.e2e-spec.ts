import {
  bookingPayload,
  createAdmin,
  createResource,
  createTestApp,
  futureInstant,
  officeInstant,
  registerUser,
  resetDatabase,
  Session,
  TestContext,
} from './support/test-app';

describe('Booking rules (e2e)', () => {
  let ctx: TestContext;
  let admin: Session;
  let user: Session;

  const auth = (s: Session) => ({ Authorization: `Bearer ${s.accessToken}` });
  const create = (s: Session, body: object) => ctx.http().post('/api/bookings').set(auth(s)).send(body);

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx);
    admin = await createAdmin(ctx);
    user = await registerUser(ctx);
  });
  afterAll(() => ctx.close());

  describe('validation', () => {
    it.each([
      ['shorter than 15 minutes', (r: string) => bookingPayload(r, futureInstant(2), 0), 'BOOKING_INVALID_INTERVAL'],
      ['not aligned to 15 minutes', (r: string) => bookingPayload(r, futureInstant(2, 10, 5)), 'BOOKING_NOT_ALIGNED'],
      ['longer than 4 hours', (r: string) => bookingPayload(r, futureInstant(2), 255), 'BOOKING_INVALID_DURATION'],
      ['in the past', (r: string) => bookingPayload(r, futureInstant(-1)), 'BOOKING_IN_PAST'],
      ['more than 30 days ahead', (r: string) => bookingPayload(r, futureInstant(31)), 'BOOKING_TOO_FAR'],
    ])('rejects a booking %s with 422 %s', async (_name, payload, code) => {
      const resource = await createResource(ctx, admin);
      const res = await create(user, payload(resource.id)).expect(422);
      expect(res.body.code).toBe(code);
    });

    it('accepts the exact boundaries: 15 minutes and 4 hours', async () => {
      const resource = await createResource(ctx, admin);
      await create(user, bookingPayload(resource.id, futureInstant(2, 8), 15)).expect(201);
      await create(user, bookingPayload(resource.id, futureInstant(2, 12), 240)).expect(201);
    });

    it('enforces working hours in the office time zone, not UTC', async () => {
      const kyiv = await createResource(ctx, admin, { timezone: 'Europe/Kyiv', workingHours: { start: '08:00', end: '20:00' } });

      await create(user, bookingPayload(kyiv.id, officeInstant('Europe/Kyiv', 2, 8))).expect(201);
      await create(user, bookingPayload(kyiv.id, officeInstant('Europe/Kyiv', 3, 19), 60)).expect(201);

      const early = await create(user, bookingPayload(kyiv.id, officeInstant('Europe/Kyiv', 4, 7, 45), 30)).expect(422);
      expect(early.body.code).toBe('BOOKING_OUTSIDE_WORKING_HOURS');
      const late = await create(user, bookingPayload(kyiv.id, officeInstant('Europe/Kyiv', 4, 19, 45), 30)).expect(422);
      expect(late.body.code).toBe('BOOKING_OUTSIDE_WORKING_HOURS');
    });

    it('rejects an unknown or inactive resource', async () => {
      const resource = await createResource(ctx, admin);
      await create(user, bookingPayload('3f1f7d9e-0000-4000-8000-000000000000', futureInstant(2))).expect(404);

      await ctx.http().patch(`/api/resources/${resource.id}`).set(auth(admin)).send({ isActive: false }).expect(200);
      const res = await create(user, bookingPayload(resource.id, futureInstant(2))).expect(422);
      expect(res.body.code).toBe('RESOURCE_INACTIVE');
    });
  });

  describe('cancellation policy', () => {
    it('lets the author cancel, keeps the row with status CANCELLED and frees the slot', async () => {
      const resource = await createResource(ctx, admin);
      const booking = (await create(user, bookingPayload(resource.id, futureInstant(2))).expect(201)).body;

      const res = await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(user)).expect(200);
      expect(res.body.status).toBe('CANCELLED');
      expect(await ctx.prisma.booking.count()).toBe(1);
      await create(await registerUser(ctx), bookingPayload(resource.id, futureInstant(2))).expect(201);
    });

    it('forbids other users but allows an admin; double cancel is a conflict', async () => {
      const resource = await createResource(ctx, admin);
      const stranger = await registerUser(ctx);
      const booking = (await create(user, bookingPayload(resource.id, futureInstant(2))).expect(201)).body;

      const forbidden = await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(stranger)).expect(403);
      expect(forbidden.body.code).toBe('FORBIDDEN');
      await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(admin)).expect(200);
      const again = await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(admin)).expect(409);
      expect(again.body.code).toBe('BOOKING_NOT_ACTIVE');
    });

    it('the author cannot cancel within 15 minutes of the start, an admin always can', async () => {
      const resource = await createResource(ctx, admin);
      const soon = new Date(Math.ceil(Date.now() / 900_000) * 900_000);
      const booking = await ctx.prisma.booking.create({
        data: { resourceId: resource.id, userId: user.userId, startAt: soon, endAt: new Date(soon.getTime() + 900_000), title: 'soon' },
      });
      expect(soon.getTime() - Date.now()).toBeLessThan(15 * 60_000);

      const late = await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(user)).expect(422);
      expect(late.body.code).toBe('BOOKING_CANCEL_TOO_LATE');
      await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(admin)).expect(200);
    });
  });

  describe('rescheduling', () => {
    it('keeps one consistent result when the same booking is moved to several resources at once', async () => {
      const origin = await createResource(ctx, admin);
      const targets = await Promise.all(Array.from({ length: 6 }, () => createResource(ctx, admin)));
      const booking = (await create(user, bookingPayload(origin.id, futureInstant(2))).expect(201)).body;

      const responses = await Promise.all(
        targets.map((target) => ctx.http().patch(`/api/bookings/${booking.id}`).set(auth(user)).send({ resourceId: target.id })),
      );
      const moved = responses.filter((r) => r.status === 200);
      expect(responses.every((r) => r.status === 200 || (r.status === 409 && r.body.code === 'CONFLICT'))).toBe(true);
      expect(moved.length).toBeGreaterThan(0);

      const final = await ctx.prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      expect(targets.map((t) => t.id)).toContain(final.resourceId);
      expect(await ctx.prisma.auditLog.count({ where: { action: 'BOOKING_RESCHEDULED', entityId: booking.id } })).toBe(moved.length);
    });

    it('moves a booking to another time and writes an audit entry', async () => {
      const resource = await createResource(ctx, admin);
      const booking = (await create(user, bookingPayload(resource.id, futureInstant(2))).expect(201)).body;
      const target = bookingPayload(resource.id, futureInstant(3, 14));

      const res = await ctx
        .http()
        .patch(`/api/bookings/${booking.id}`)
        .set(auth(user))
        .send({ startAt: target.startAt, endAt: target.endAt })
        .expect(200);
      expect(res.body.startAt).toBe(target.startAt);
      expect(await ctx.prisma.auditLog.count({ where: { action: 'BOOKING_RESCHEDULED', entityId: booking.id } })).toBe(1);
    });

    it('moves to another resource, and may overlap the booking own previous slot', async () => {
      const [a, b] = [await createResource(ctx, admin), await createResource(ctx, admin)];
      const booking = (await create(user, bookingPayload(a.id, futureInstant(2, 10))).expect(201)).body;

      const shifted = bookingPayload(a.id, futureInstant(2, 10, 30));
      await ctx
        .http()
        .patch(`/api/bookings/${booking.id}`)
        .set(auth(user))
        .send({ startAt: shifted.startAt, endAt: shifted.endAt })
        .expect(200);
      const moved = await ctx.http().patch(`/api/bookings/${booking.id}`).set(auth(user)).send({ resourceId: b.id }).expect(200);
      expect(moved.body.resourceId).toBe(b.id);
    });

    it('is atomic: a conflicting move changes nothing', async () => {
      const resource = await createResource(ctx, admin);
      const other = await registerUser(ctx);
      await create(other, bookingPayload(resource.id, futureInstant(3, 14))).expect(201);
      const booking = (await create(user, bookingPayload(resource.id, futureInstant(2, 10))).expect(201)).body;

      const target = bookingPayload(resource.id, futureInstant(3, 14, 30));
      const res = await ctx
        .http()
        .patch(`/api/bookings/${booking.id}`)
        .set(auth(user))
        .send({ startAt: target.startAt, endAt: target.endAt })
        .expect(409);
      expect(res.body.code).toBe('BOOKING_OVERLAP');

      const stored = await ctx.prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      expect(stored.startAt.toISOString()).toBe(futureInstant(2, 10).toISOString());
      expect(stored.status).toBe('ACTIVE');
    });

    it('only the author may move; cancelled bookings cannot be moved', async () => {
      const resource = await createResource(ctx, admin);
      const booking = (await create(user, bookingPayload(resource.id, futureInstant(2))).expect(201)).body;
      const target = bookingPayload(resource.id, futureInstant(3));

      await ctx
        .http()
        .patch(`/api/bookings/${booking.id}`)
        .set(auth(admin))
        .send({ startAt: target.startAt, endAt: target.endAt })
        .expect(403);
      await ctx.http().post(`/api/bookings/${booking.id}/cancel`).set(auth(user)).expect(200);
      const res = await ctx
        .http()
        .patch(`/api/bookings/${booking.id}`)
        .set(auth(user))
        .send({ startAt: target.startAt, endAt: target.endAt })
        .expect(409);
      expect(res.body.code).toBe('BOOKING_NOT_ACTIVE');
    });
  });

  describe('resource deactivation', () => {
    it('cancels all future bookings of the resource in one go and audits it', async () => {
      const resource = await createResource(ctx, admin);
      const other = await registerUser(ctx);
      await create(user, bookingPayload(resource.id, futureInstant(2))).expect(201);
      await create(other, bookingPayload(resource.id, futureInstant(3))).expect(201);

      await ctx.http().patch(`/api/resources/${resource.id}`).set(auth(admin)).send({ isActive: false }).expect(200);

      expect(await ctx.prisma.booking.count({ where: { status: 'ACTIVE' } })).toBe(0);
      expect(await ctx.prisma.booking.count({ where: { status: 'CANCELLED' } })).toBe(2);
      expect(await ctx.prisma.auditLog.count({ where: { action: 'RESOURCE_DEACTIVATED' } })).toBe(1);
    });
  });

  describe('availability', () => {
    it('returns 15-minute slots for the office day and marks booked ones unavailable', async () => {
      const resource = await createResource(ctx, admin, { workingHours: { start: '08:00', end: '12:00' } });
      const start = futureInstant(2, 9);
      await create(user, bookingPayload(resource.id, start, 30)).expect(201);

      const date = start.toISOString().slice(0, 10);
      const res = await ctx.http().get(`/api/resources/${resource.id}/availability?date=${date}`).set(auth(user)).expect(200);

      expect(res.body.slots).toHaveLength(16);
      const taken = res.body.slots.filter((s: { available: boolean }) => !s.available).map((s: { startAt: string }) => s.startAt);
      expect(taken).toEqual([start.toISOString(), new Date(start.getTime() + 900_000).toISOString()]);
    });
  });

  describe('authorization and listings', () => {
    it('hides admin endpoints from users', async () => {
      await ctx.http().get('/api/bookings').set(auth(user)).expect(403);
      await ctx.http().get('/api/audit').set(auth(user)).expect(403);
      await ctx.http().post('/api/resources').set(auth(user)).send({}).expect(403);
      await ctx.http().get('/api/reports/utilization?from=2026-01-01&to=2026-02-01').set(auth(user)).expect(403);
    });

    it('paginates my bookings with an opaque keyset cursor without gaps or duplicates', async () => {
      const resource = await createResource(ctx, admin);
      const ids: string[] = [];
      for (let i = 0; i < 12; i++) {
        const row = await ctx.prisma.booking.create({
          data: {
            resourceId: resource.id,
            userId: user.userId,
            startAt: futureInstant(1 + Math.floor(i / 4), 8 + (i % 4)),
            endAt: futureInstant(1 + Math.floor(i / 4), 8 + (i % 4), 30),
            title: `b${i}`,
          },
        });
        ids.push(row.id);
      }

      const seen: string[] = [];
      let cursor: string | null = null;
      let pages = 0;
      do {
        const res: any = await ctx
          .http()
          .get('/api/bookings/me')
          .query({ limit: 5, ...(cursor && { cursor }) })
          .set(auth(user))
          .expect(200);
        seen.push(...res.body.items.map((b: { id: string }) => b.id));
        cursor = res.body.nextCursor;
        pages++;
      } while (cursor);

      expect(pages).toBe(3);
      expect(seen).toHaveLength(12);
      expect(new Set(seen).size).toBe(12);
      expect([...seen].sort()).toEqual([...ids].sort());
    });

    it('rejects a tampered cursor with 400 INVALID_CURSOR', async () => {
      const res = await ctx.http().get('/api/bookings/me?cursor=%25%25%25').set(auth(user)).expect(400);
      expect(res.body.code).toBe('INVALID_CURSOR');
    });

    it('admin lists all bookings with filters and reads the audit log', async () => {
      const resource = await createResource(ctx, admin);
      const other = await registerUser(ctx);
      await create(user, bookingPayload(resource.id, futureInstant(2))).expect(201);
      await create(other, bookingPayload(resource.id, futureInstant(3))).expect(201);

      const all = await ctx.http().get('/api/bookings').set(auth(admin)).expect(200);
      expect(all.body.items).toHaveLength(2);
      const filtered = await ctx.http().get('/api/bookings').query({ userId: other.userId, status: 'ACTIVE' }).set(auth(admin)).expect(200);
      expect(filtered.body.items.map((b: { userId: string }) => b.userId)).toEqual([other.userId]);

      const audit = await ctx.http().get('/api/audit').query({ limit: 100 }).set(auth(admin)).expect(200);
      expect(audit.body.items.filter((a: { action: string }) => a.action === 'BOOKING_CREATED')).toHaveLength(2);
    });
  });
});
