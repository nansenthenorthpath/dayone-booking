import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { BookingStatus } from '@task-manager/shared';
import { decodeCursor, Page, toPage } from '../common/pagination/cursor';
import { PrismaService } from '../prisma/prisma.service';
import { BookingDto } from './dto/booking.dto';

export interface BookingListFilter {
  limit: number;
  cursor?: string;
  userId?: string;
  resourceId?: string;
  status?: BookingStatus;
  from?: Date;
  to?: Date;
}

interface BookingRow {
  id: string;
  resource_id: string;
  resource_name: string;
  user_id: string;
  user_email: string;
  start_at: Date;
  end_at: Date;
  status: BookingStatus;
  title: string;
  created_at: Date;
}

@Injectable()
export class BookingsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  /** Keyset pagination over (start_at, id); never OFFSET. */
  async list(filter: BookingListFilter): Promise<Page<BookingDto>> {
    const conditions: Prisma.Sql[] = [];
    if (filter.userId) conditions.push(Prisma.sql`b.user_id = ${filter.userId}::uuid`);
    if (filter.resourceId) conditions.push(Prisma.sql`b.resource_id = ${filter.resourceId}::uuid`);
    if (filter.status) conditions.push(Prisma.sql`b.status = ${filter.status}::"BookingStatus"`);
    if (filter.from) conditions.push(Prisma.sql`b.start_at >= ${filter.from}`);
    if (filter.to) conditions.push(Prisma.sql`b.start_at < ${filter.to}`);
    if (filter.cursor) {
      const after = decodeCursor(filter.cursor);
      conditions.push(Prisma.sql`(b.start_at, b.id) > (${after.at}, ${after.id}::uuid)`);
    }
    const where = conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;

    const rows = await this.prisma.$queryRaw<BookingRow[]>`
      SELECT b.id, b.resource_id, r.name AS resource_name, b.user_id, u.email AS user_email,
             b.start_at, b.end_at, b.status, b.title, b.created_at
      FROM bookings b
      JOIN resources r ON r.id = b.resource_id
      JOIN users u ON u.id = b.user_id
      ${where}
      ORDER BY b.start_at ASC, b.id ASC
      LIMIT ${filter.limit + 1}`;

    const items = rows.map((row): BookingDto => ({
      id: row.id,
      resourceId: row.resource_id,
      resourceName: row.resource_name,
      userId: row.user_id,
      userEmail: row.user_email,
      startAt: row.start_at,
      endAt: row.end_at,
      status: row.status,
      title: row.title,
      createdAt: row.created_at,
    }));
    return toPage(items, filter.limit, (b) => ({ at: b.startAt, id: b.id }));
  }
}
