import { execSync } from 'child_process';
import { PostgreSqlContainer } from '@testcontainers/postgresql';

/**
 * Runs the e2e suite against a real PostgreSQL. Uses E2E_DATABASE_URL when provided,
 * otherwise starts a throwaway postgres:16 container via Testcontainers.
 */
export default async function globalSetup(): Promise<void> {
  let url = process.env.E2E_DATABASE_URL;
  if (!url) {
    const container = await new PostgreSqlContainer('postgres:16-alpine').start();
    (globalThis as { __PG_CONTAINER__?: unknown }).__PG_CONTAINER__ = container;
    url = container.getConnectionUri();
  }
  process.env.DATABASE_URL = url;
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: { ...process.env, DATABASE_URL: url } });
}
