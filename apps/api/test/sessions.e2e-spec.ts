import { createTestApp, extractRefreshCookie, PASSWORD, registerUser, resetDatabase, TestContext } from './support/test-app';

describe('Sessions and account security (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(() => resetDatabase(ctx));
  afterAll(() => ctx.close());

  async function signInFrom(email: string, userAgent: string) {
    const res = await ctx.http().post('/api/auth/login').set('User-Agent', userAgent).send({ email, password: PASSWORD }).expect(200);
    return { accessToken: res.body.accessToken as string, cookie: extractRefreshCookie(res.headers['set-cookie'] as unknown as string[]) };
  }

  it('lists devices with metadata, marks the current one and keeps it after a token rotation', async () => {
    const first = await registerUser(ctx, 'dev@example.com');
    const second = await signInFrom('dev@example.com', 'Mozilla/5.0 (iPhone) Safari');

    const list = await ctx
      .http()
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${second.accessToken}`)
      .set('Cookie', second.cookie)
      .expect(200);
    expect(list.body).toHaveLength(2);
    expect(list.body.filter((s: { current: boolean }) => s.current)).toHaveLength(1);
    expect(list.body.find((s: { current: boolean }) => s.current).userAgent).toContain('iPhone');

    const rotated = await ctx.http().post('/api/auth/refresh').set('Cookie', second.cookie).expect(200);
    const after = await ctx
      .http()
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${rotated.body.accessToken}`)
      .set('Cookie', extractRefreshCookie(rotated.headers['set-cookie'] as unknown as string[]))
      .expect(200);
    expect(after.body).toHaveLength(2);
    expect(first.userId).toBeDefined();
  });

  it('revokes one device so its refresh token stops working, and 404s for other users sessions', async () => {
    const mine = await registerUser(ctx, 'one@example.com');
    const other = await signInFrom('one@example.com', 'Chrome on Windows');
    const stranger = await registerUser(ctx, 'two@example.com');

    const list = await ctx
      .http()
      .get('/api/auth/sessions')
      .set('Authorization', `Bearer ${mine.accessToken}`)
      .set('Cookie', mine.refreshCookie)
      .expect(200);
    const target = list.body.find((s: { current: boolean }) => !s.current);

    await ctx.http().delete(`/api/auth/sessions/${target.id}`).set('Authorization', `Bearer ${stranger.accessToken}`).expect(404);
    await ctx
      .http()
      .delete(`/api/auth/sessions/${target.id}`)
      .set('Authorization', `Bearer ${mine.accessToken}`)
      .set('Cookie', mine.refreshCookie)
      .expect(204);

    await ctx.http().post('/api/auth/refresh').set('Cookie', other.cookie).expect(401);
    await ctx.http().post('/api/auth/refresh').set('Cookie', mine.refreshCookie).expect(200);
  });

  it('changes the password, rejects a wrong current password and signs out the other devices', async () => {
    const mine = await registerUser(ctx, 'pw@example.com');
    const other = await signInFrom('pw@example.com', 'Firefox');

    const wrong = await ctx
      .http()
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${mine.accessToken}`)
      .send({ currentPassword: 'Nope-nope-1', newPassword: 'Brand-new-pass1' })
      .expect(400);
    expect(wrong.body.details[0]).toEqual({ field: 'currentPassword', messages: ['Current password is incorrect'] });

    await ctx
      .http()
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${mine.accessToken}`)
      .set('Cookie', mine.refreshCookie)
      .send({ currentPassword: PASSWORD, newPassword: 'Brand-new-pass1' })
      .expect(204);

    await ctx.http().post('/api/auth/refresh').set('Cookie', other.cookie).expect(401);
    await ctx.http().post('/api/auth/refresh').set('Cookie', mine.refreshCookie).expect(200);
    await ctx.http().post('/api/auth/login').send({ email: 'pw@example.com', password: 'Brand-new-pass1' }).expect(200);
  });

  it('updates the profile time zone and rejects an invalid one', async () => {
    const me = await registerUser(ctx, 'tz@example.com');
    const ok = await ctx
      .http()
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${me.accessToken}`)
      .send({ timezone: 'America/New_York' })
      .expect(200);
    expect(ok.body.timezone).toBe('America/New_York');
    await ctx.http().patch('/api/users/me').set('Authorization', `Bearer ${me.accessToken}`).send({ timezone: 'Mars/Base' }).expect(400);
  });
});
