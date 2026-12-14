import { validateEnv } from './env.validation';

describe('validateEnv', () => {
  const valid = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'a-long-enough-secret-value' };

  it('applies defaults and coerces types', () => {
    const env = validateEnv({ ...valid, COOKIE_SECURE: 'false', PORT: '4000' });
    expect(env).toMatchObject({ PORT: 4000, COOKIE_SECURE: false, REFRESH_TTL_DAYS: 7, LOGIN_RATE_LIMIT: 5, JWT_ACCESS_TTL: '15m' });
  });

  it('refuses to start without JWT_SECRET', () => {
    expect(() => validateEnv({ DATABASE_URL: 'postgresql://x' })).toThrow(/JWT_SECRET/);
  });

  it('refuses a short JWT_SECRET', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(/at least 16/);
  });

  it('refuses a missing DATABASE_URL', () => {
    expect(() => validateEnv({ JWT_SECRET: valid.JWT_SECRET })).toThrow(/DATABASE_URL/);
  });
});
