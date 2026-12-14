import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { decodeCursor, Page, toPage } from '../common/pagination/cursor';
import { PrismaService } from '../infrastructure/database/prisma.service';

export interface AuditRecord {
  id: string;
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  payload: unknown;
  createdAt: Date;
}

interface AuditRow {
  id: string;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string;
  payload: unknown;
  created_at: Date;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async list(limit: number, cursor?: string): Promise<Page<AuditRecord>> {
    const after = cursor ? decodeCursor(cursor) : null;
    const keyset = after ? Prisma.sql`WHERE (created_at, id) < (${after.at}, ${after.id}::uuid)` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<AuditRow[]>`
      SELECT id, actor_id, action, entity, entity_id, payload, created_at
      FROM audit_logs
      ${keyset}
      ORDER BY created_at DESC, id DESC
      LIMIT ${limit + 1}`;
    const records = rows.map((r): AuditRecord => ({
      id: r.id,
      actorId: r.actor_id,
      action: r.action,
      entity: r.entity,
      entityId: r.entity_id,
      payload: r.payload,
      createdAt: r.created_at,
    }));
    return toPage(records, limit, (r) => ({ at: r.createdAt, id: r.id }));
  }
}
