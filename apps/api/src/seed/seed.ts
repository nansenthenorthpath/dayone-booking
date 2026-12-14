import { Logger } from '@nestjs/common';
import { Prisma, PrismaClient, ResourceType } from '@prisma/client';
import { PasswordHasher } from '../auth/password-hasher';

export const SEED_ADMIN = { email: 'admin@example.com', password: 'Admin123!' };
export const SEED_USER_PASSWORD = 'Password123!';

const USER_TIMEZONES = ['Europe/Kyiv', 'Europe/Berlin', 'America/New_York', 'Asia/Tokyo'];
const PAST_DAYS = 200;

const EQUIPMENT_NAMES = ['Projector', '3D Printer', 'Camera Kit'];

const RESOURCES: { name: string; type: ResourceType; capacity: number }[] = [
  ...Array.from({ length: 6 }, (_, i) => ({ name: `Room ${String.fromCharCode(65 + i)}`, type: 'ROOM' as const, capacity: 4 + i * 2 })),
  ...Array.from({ length: 6 }, (_, i) => ({ name: `Desk ${i + 1}`, type: 'DESK' as const, capacity: 1 })),
  ...EQUIPMENT_NAMES.map((name) => ({ name, type: 'EQUIPMENT' as const, capacity: 1 })),
];

const logger = new Logger('Seed');

async function seed(prisma: Prisma.TransactionClient): Promise<void> {
  const passwords = new PasswordHasher();
  const adminHash = await passwords.hash(SEED_ADMIN.password);
  const userHash = await passwords.hash(SEED_USER_PASSWORD);

  await prisma.user.create({ data: { email: SEED_ADMIN.email, passwordHash: adminHash, role: 'ADMIN', timezone: 'Europe/Kyiv' } });
  await prisma.user.createMany({
    data: Array.from({ length: 20 }, (_, i) => ({
      email: `user${String(i + 1).padStart(2, '0')}@example.com`,
      passwordHash: userHash,
      timezone: USER_TIMEZONES[i % USER_TIMEZONES.length] ?? 'Europe/Kyiv',
    })),
  });

  await prisma.resource.createMany({
    data: RESOURCES.map((r, i) => ({
      name: r.name,
      type: r.type,
      capacity: r.capacity,
      timezone: i % 7 === 6 ? 'Europe/Berlin' : 'Europe/Kyiv',
      workStartMinute: i % 5 === 4 ? 6 * 60 : 8 * 60,
      workEndMinute: i % 5 === 4 ? 22 * 60 : 20 * 60,
    })),
  });

  await prisma.$executeRaw`
    WITH u AS (SELECT array_agg(id ORDER BY email) AS ids FROM users WHERE role = 'USER'),
    slots(n, s, e) AS (VALUES (1, time '09:00', time '10:00'), (2, time '11:00', time '12:30'), (3, time '14:00', time '15:00'), (4, time '16:00', time '17:30')),
    res AS (SELECT id, timezone, row_number() OVER (ORDER BY name) AS rn FROM resources)
    INSERT INTO bookings (resource_id, user_id, start_at, end_at, status, title)
    SELECT r.id,
           u.ids[1 + ((r.rn + g.d + s.n) % 20)],
           ((current_date - g.d::int) + s.s) AT TIME ZONE r.timezone,
           ((current_date - g.d::int) + s.e) AT TIME ZONE r.timezone,
           (CASE WHEN (r.rn * 7 + g.d * 3 + s.n) % 10 = 0 THEN 'CANCELLED' ELSE 'ACTIVE' END)::"BookingStatus",
           'Seeded booking #' || r.rn || '-' || g.d || '-' || s.n
    FROM res r CROSS JOIN generate_series(1, ${PAST_DAYS}::int) AS g(d) CROSS JOIN slots s CROSS JOIN u`;

  await prisma.$executeRaw`
    WITH u AS (SELECT array_agg(id ORDER BY email) AS ids FROM users WHERE role = 'USER'),
    res AS (SELECT id, timezone, row_number() OVER (ORDER BY name) AS rn FROM resources)
    INSERT INTO bookings (resource_id, user_id, start_at, end_at, status, title)
    SELECT r.id,
           u.ids[1 + ((r.rn - 1) / 2)],
           ((current_date + (1 + r.rn % 5)::int) + time '18:00') AT TIME ZONE r.timezone,
           ((current_date + (1 + r.rn % 5)::int) + time '19:00') AT TIME ZONE r.timezone,
           'ACTIVE', 'Upcoming seeded booking ' || r.rn
    FROM res r CROSS JOIN u WHERE r.rn <= 15`;

  const bookings = await prisma.booking.count();
  logger.log(`Seeded 1 admin, 20 users, ${RESOURCES.length} resources, ${bookings} bookings`);
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    if ((await prisma.user.count()) > 0) {
      logger.log('Seed skipped: database already contains users');
      return;
    }
    await prisma.$transaction(seed, { timeout: 120_000 });
    await prisma.$executeRaw`ANALYZE`;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  logger.error(error instanceof Error ? error.stack : String(error));
  process.exit(1);
});
