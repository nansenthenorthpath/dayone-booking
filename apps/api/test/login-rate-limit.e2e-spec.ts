import './support/low-login-limit-env';
import { createTestApp, TestContext } from './support/test-app';

describe('Login rate limiting (e2e)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  it('blocks the 4th attempt per IP + e-mail but not other e-mails', async () => {
    const attempt = (email: string) => ctx.http().post('/api/auth/login').send({ email, password: 'Wrong-pass1' });
    for (let i = 0; i < 3; i++) await attempt('victim@example.com').expect(401);

    const blocked = await attempt('victim@example.com').expect(429);
    expect(blocked.body.code).toBe('TOO_MANY_REQUESTS');
    await attempt('someone-else@example.com').expect(401);
  });
});
