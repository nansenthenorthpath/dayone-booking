import { randomUUID } from 'crypto';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { DateTime } from 'luxon';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/infrastructure/database/prisma.service';

export interface TestContext {
  app: NestExpressApplication;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
  close: () => Promise<void>;
}

export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return {
    app,
    prisma: app.get(PrismaService),
    http: () => request(app.getHttpServer()),
    close: () => app.close(),
  };
}

export const PASSWORD = 'Password123!';

export interface Session {
  accessToken: string;
  refreshCookie: string;
  userId: string;
  email: string;
}

export function extractRefreshCookie(setCookie: string[] | undefined): string {
  const header = setCookie?.find((c) => c.startsWith('refresh_token='));
  if (!header) throw new Error('refresh_token cookie was not set');
  return header.split(';')[0] ?? header;
}

export async function registerUser(ctx: TestContext, email = `${randomUUID()}@example.com`, timezone = 'Europe/Kyiv'): Promise<Session> {
  const res = await ctx.http().post('/api/auth/register').send({ email, password: PASSWORD, timezone }).expect(201);
  return {
    accessToken: res.body.accessToken,
    refreshCookie: extractRefreshCookie(res.headers['set-cookie'] as unknown as string[]),
    userId: res.body.user.id,
    email: res.body.user.email,
  };
}

export async function createAdmin(ctx: TestContext): Promise<Session> {
  const session = await registerUser(ctx);
  await ctx.prisma.user.update({ where: { id: session.userId }, data: { role: 'ADMIN' } });
  const res = await ctx.http().post('/api/auth/login').send({ email: session.email, password: PASSWORD }).expect(200);
  return {
    ...session,
    accessToken: res.body.accessToken,
    refreshCookie: extractRefreshCookie(res.headers['set-cookie'] as unknown as string[]),
  };
}

export async function createResource(
  ctx: TestContext,
  admin: Session,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; [key: string]: unknown }> {
  const res = await ctx
    .http()
    .post('/api/resources')
    .set('Authorization', `Bearer ${admin.accessToken}`)
    .send({
      name: `Room ${randomUUID().slice(0, 8)}`,
      type: 'ROOM',
      capacity: 4,
      timezone: 'UTC',
      workingHours: { start: '00:00', end: '24:00' },
      ...overrides,
    })
    .expect(201);
  return res.body;
}

/** A 15-minute aligned UTC instant `daysAhead` days from now at the given hour (default 10:00). */
export function futureInstant(daysAhead: number, hour = 10, minute = 0): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysAhead);
  date.setUTCHours(hour, minute, 0, 0);
  return date;
}

/** The instant of a wall-clock time in the given office zone, `daysAhead` days from today. */
export function officeInstant(timezone: string, daysAhead: number, hour: number, minute = 0): Date {
  const day = DateTime.now().setZone(timezone).plus({ days: daysAhead });
  return day.set({ hour, minute, second: 0, millisecond: 0 }).toJSDate();
}

export function bookingPayload(resourceId: string, start: Date, minutes = 60, title = 'Meeting') {
  return { resourceId, startAt: start.toISOString(), endAt: new Date(start.getTime() + minutes * 60_000).toISOString(), title };
}

export async function resetDatabase(ctx: TestContext): Promise<void> {
  await ctx.prisma.$executeRawUnsafe(
    'TRUNCATE users, resources, bookings, audit_logs, refresh_tokens, idempotency_keys RESTART IDENTITY CASCADE',
  );
}
