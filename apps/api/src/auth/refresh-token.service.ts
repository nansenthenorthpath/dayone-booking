import { createHash, randomBytes, randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../common/clock/clock';
import { PrismaService, Tx } from '../prisma/prisma.service';

export type RotationResult =
  { status: 'rotated'; userId: string; token: string } | { status: 'invalid' } | { status: 'expired' } | { status: 'reused' };

const DAY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class RefreshTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly clock: Clock,
  ) {}

  static hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  get ttlMs(): number {
    return this.config.getOrThrow<number>('REFRESH_TTL_DAYS') * DAY_MS;
  }

  async issue(db: Tx | PrismaService, userId: string, familyId: string = randomUUID()): Promise<string> {
    const token = randomBytes(48).toString('base64url');
    await db.refreshToken.create({
      data: {
        userId,
        familyId,
        tokenHash: RefreshTokenService.hash(token),
        expiresAt: new Date(this.clock.now().getTime() + this.ttlMs),
      },
    });
    return token;
  }

  /**
   * Atomically swaps a refresh token for a new one in the same family.
   * Presenting an already revoked token revokes the whole family (token theft signal).
   */
  async rotate(token: string): Promise<RotationResult> {
    const rotation = await this.prisma.$transaction(async (tx): Promise<RotationResult & { familyId?: string }> => {
      const existing = await tx.refreshToken.findUnique({ where: { tokenHash: RefreshTokenService.hash(token) } });
      if (!existing) return { status: 'invalid' };

      const claimed = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: this.clock.now() },
      });
      if (claimed.count === 0) return { status: 'reused', familyId: existing.familyId };
      if (existing.expiresAt <= this.clock.now()) return { status: 'expired' };

      const next = await this.issue(tx, existing.userId, existing.familyId);
      return { status: 'rotated', userId: existing.userId, token: next };
    });

    if (rotation.status === 'reused' && rotation.familyId) {
      await this.revokeFamily(rotation.familyId);
    }
    return rotation;
  }

  async revokeByToken(token: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: RefreshTokenService.hash(token), revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: this.clock.now() } });
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: this.clock.now() } });
  }
}
