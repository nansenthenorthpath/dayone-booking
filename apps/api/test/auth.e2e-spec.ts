import * as bcrypt from 'bcryptjs';
import { createTestApp, extractRefreshCookie, PASSWORD, registerUser, resetDatabase, TestContext } from './support/test-app';

describe('Auth (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(() => resetDatabase(ctx));
  afterAll(() => ctx.close());

  it('registers a user, sets a hardened refresh cookie and stores only a token hash', async () => {
    const res = await ctx
      .http()
      .post('/api/auth/register')
      .send({ email: 'Ann@Example.com', password: PASSWORD, timezone: 'Europe/Kyiv' })
      .expect(201);

    expect(res.body.user).toMatchObject({ email: 'ann@example.com', role: 'USER', timezone: 'Europe/Kyiv' });
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('refresh_token='))!;
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('SameSite=Strict');

    const rawToken = extractRefreshCookie([cookie]).split('=')[1];
    const stored = await ctx.prisma.refreshToken.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.tokenHash).not.toBe(rawToken);
    expect(stored[0]?.tokenHash).toHaveLength(64);
  });

  it('rejects duplicate e-mails, weak passwords and invalid time zones with the unified error format', async () => {
    await registerUser(ctx, 'dup@example.com');
    const dup = await ctx
      .http()
      .post('/api/auth/register')
      .send({ email: 'dup@example.com', password: PASSWORD, timezone: 'Europe/Kyiv' })
      .expect(409);
    expect(dup.body.code).toBe('EMAIL_TAKEN');

    const invalid = await ctx.http().post('/api/auth/register').send({ email: 'bad', password: '123', timezone: 'Mars/Base' }).expect(400);
    expect(invalid.body.code).toBe('VALIDATION_FAILED');
    expect(invalid.body.details.map((d: { field: string }) => d.field).sort()).toEqual(['email', 'password', 'timezone']);
  });

  it('logs in with valid credentials only', async () => {
    await registerUser(ctx, 'login@example.com');
    await ctx.http().post('/api/auth/login').send({ email: 'login@example.com', password: PASSWORD }).expect(200);
    const bad = await ctx.http().post('/api/auth/login').send({ email: 'login@example.com', password: 'Wrong-pass1' }).expect(401);
    expect(bad.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('stores argon2id hashes and upgrades a legacy bcrypt hash on the next login', async () => {
    const session = await registerUser(ctx);
    const created = await ctx.prisma.user.findUniqueOrThrow({ where: { id: session.userId } });
    expect(created.passwordHash.startsWith('$argon2id$')).toBe(true);

    await ctx.prisma.user.update({ where: { id: session.userId }, data: { passwordHash: await bcrypt.hash(PASSWORD, 4) } });
    await ctx.http().post('/api/auth/login').send({ email: created.email, password: PASSWORD }).expect(200);

    const upgraded = await ctx.prisma.user.findUniqueOrThrow({ where: { id: session.userId } });
    expect(upgraded.passwordHash.startsWith('$argon2id$')).toBe(true);
    await ctx.http().post('/api/auth/login').send({ email: created.email, password: PASSWORD }).expect(200);
  });

  it('protects endpoints without an access token', async () => {
    const res = await ctx.http().get('/api/resources').expect(401);
    expect(res.body).toMatchObject({ code: 'UNAUTHORIZED' });
  });

  describe('refresh token rotation', () => {
    it('issues a new token on every refresh and revokes the previous one', async () => {
      const session = await registerUser(ctx);
      const refreshed = await ctx.http().post('/api/auth/refresh').set('Cookie', session.refreshCookie).expect(200);
      const next = extractRefreshCookie(refreshed.headers['set-cookie'] as unknown as string[]);

      expect(next).not.toBe(session.refreshCookie);
      expect(refreshed.body.accessToken).toBeTruthy();
      const tokens = await ctx.prisma.refreshToken.findMany({ orderBy: { createdAt: 'asc' } });
      expect(tokens).toHaveLength(2);
      expect(tokens[0]?.revokedAt).not.toBeNull();
      expect(tokens[1]?.revokedAt).toBeNull();
      expect(tokens[0]?.familyId).toBe(tokens[1]?.familyId);
    });

    it('revokes the whole token family when a revoked token is presented again', async () => {
      const session = await registerUser(ctx);
      const first = await ctx.http().post('/api/auth/refresh').set('Cookie', session.refreshCookie).expect(200);
      const second = extractRefreshCookie(first.headers['set-cookie'] as unknown as string[]);

      const reuse = await ctx.http().post('/api/auth/refresh').set('Cookie', session.refreshCookie).expect(401);
      expect(reuse.body.code).toBe('REFRESH_TOKEN_REUSED');

      expect(await ctx.prisma.refreshToken.count({ where: { revokedAt: null } })).toBe(0);
      const legit = await ctx.http().post('/api/auth/refresh').set('Cookie', second).expect(401);
      expect(legit.body.code).toBe('REFRESH_TOKEN_REUSED');
    });

    it('lets exactly one of several concurrent refreshes with the same token succeed', async () => {
      const session = await registerUser(ctx);
      const results = await Promise.all(
        Array.from({ length: 5 }, () => ctx.http().post('/api/auth/refresh').set('Cookie', session.refreshCookie)),
      );
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status === 401)).toHaveLength(4);
    });

    it('does not affect other sessions of the same user when one family is compromised', async () => {
      const first = await registerUser(ctx, 'multi@example.com');
      const loginRes = await ctx.http().post('/api/auth/login').send({ email: 'multi@example.com', password: PASSWORD }).expect(200);
      const other = extractRefreshCookie(loginRes.headers['set-cookie'] as unknown as string[]);

      await ctx.http().post('/api/auth/refresh').set('Cookie', first.refreshCookie).expect(200);
      await ctx.http().post('/api/auth/refresh').set('Cookie', first.refreshCookie).expect(401);
      await ctx.http().post('/api/auth/refresh').set('Cookie', other).expect(200);
    });

    it('rejects a missing or unknown refresh token', async () => {
      const missing = await ctx.http().post('/api/auth/refresh').expect(401);
      expect(missing.body.code).toBe('REFRESH_TOKEN_INVALID');
      await ctx.http().post('/api/auth/refresh').set('Cookie', 'refresh_token=nope').expect(401);
    });
  });

  describe('logout', () => {
    it('revokes the current session only', async () => {
      const a = await registerUser(ctx, 'out@example.com');
      const loginRes = await ctx.http().post('/api/auth/login').send({ email: 'out@example.com', password: PASSWORD }).expect(200);
      const b = extractRefreshCookie(loginRes.headers['set-cookie'] as unknown as string[]);

      await ctx.http().post('/api/auth/logout').set('Cookie', a.refreshCookie).expect(204);
      await ctx.http().post('/api/auth/refresh').set('Cookie', a.refreshCookie).expect(401);
      await ctx.http().post('/api/auth/refresh').set('Cookie', b).expect(200);
    });

    it('logout-all revokes every session of the user', async () => {
      const a = await registerUser(ctx, 'all@example.com');
      const loginRes = await ctx.http().post('/api/auth/login').send({ email: 'all@example.com', password: PASSWORD }).expect(200);
      const b = extractRefreshCookie(loginRes.headers['set-cookie'] as unknown as string[]);

      await ctx.http().post('/api/auth/logout-all').set('Authorization', `Bearer ${a.accessToken}`).expect(204);
      await ctx.http().post('/api/auth/refresh').set('Cookie', a.refreshCookie).expect(401);
      await ctx.http().post('/api/auth/refresh').set('Cookie', b).expect(401);
    });
  });
});
