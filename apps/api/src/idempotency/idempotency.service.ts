import { createHash } from 'crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IDEMPOTENCY_TTL_HOURS } from '@task-manager/shared';
import { AppException } from '../common/errors/app.exception';
import { Clock } from '../infrastructure/clock/clock';
import { Tx } from '../infrastructure/database/prisma.service';

const HOUR_MS = 60 * 60 * 1000;

@Injectable()
export class IdempotencyService {
  constructor(private readonly clock: Clock) {}

  static hashRequest(payload: unknown): string {
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  // Caller must hold the user lock, otherwise two concurrent first requests could both miss the key.
  async findReplay<T>(tx: Tx, userId: string, key: string, requestHash: string): Promise<T | null> {
    const cutoff = new Date(this.clock.now().getTime() - IDEMPOTENCY_TTL_HOURS * HOUR_MS);
    await tx.idempotencyKey.deleteMany({ where: { userId, key, createdAt: { lt: cutoff } } });

    const stored = await tx.idempotencyKey.findUnique({ where: { userId_key: { userId, key } } });
    if (!stored) return null;
    if (stored.requestHash !== requestHash) {
      throw AppException.unprocessable('IDEMPOTENCY_KEY_REUSED', 'This Idempotency-Key was already used with a different request');
    }
    // The body was written by store() from the same response type.
    return stored.responseBody as T;
  }

  async store(tx: Tx, userId: string, key: string, requestHash: string, body: unknown): Promise<void> {
    await tx.idempotencyKey.create({
      data: { userId, key, requestHash, statusCode: 201, responseBody: JSON.parse(JSON.stringify(body)) as Prisma.InputJsonValue },
    });
  }
}
