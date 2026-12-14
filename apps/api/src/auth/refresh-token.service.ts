import { createHash, randomBytes, randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Clock } from '../infrastructure/clock/clock';
import { PrismaService, Tx } from '../infrastructure/database/prisma.service';

export interface DeviceInfo {
  userAgent: string | null;
  ip: string | null;
}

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

  async issue(
    db: Tx | PrismaService,
    userId: string,
    device: DeviceInfo,
    family: { id: string; signedInAt: Date } = { id: randomUUID(), signedInAt: this.clock.now() },
  ): Promise<string> {
    const token = randomBytes(48).toString('base64url');
    await db.refreshToken.create({
      data: {
        userId,
        familyId: family.id,
        signedInAt: family.signedInAt,
        userAgent: device.userAgent,
        ip: device.ip,
        tokenHash: RefreshTokenService.hash(token),
        expiresAt: new Date(this.clock.now().getTime() + this.ttlMs),
      },
    });
    return token;
  }

  // Reusing a revoked token signals theft, so the whole family is revoked.
  async rotate(token: string, device: DeviceInfo): Promise<RotationResult> {
    const rotation = await this.prisma.$transaction(async (tx): Promise<RotationResult & { familyId?: string }> => {
      const existing = await tx.refreshToken.findUnique({ where: { tokenHash: RefreshTokenService.hash(token) } });
      if (!existing) return { status: 'invalid' };

      const claimed = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: this.clock.now() },
      });
      if (claimed.count === 0) return { status: 'reused', familyId: existing.familyId };
      if (existing.expiresAt <= this.clock.now()) return { status: 'expired' };

      const next = await this.issue(
        tx,
        existing.userId,
        { userAgent: existing.userAgent, ip: device.ip ?? existing.ip },
        { id: existing.familyId, signedInAt: existing.signedInAt },
      );
      return { status: 'rotated', userId: existing.userId, token: next };
    });

    if (rotation.status === 'reused' && rotation.familyId) {
      await this.revokeFamily(rotation.familyId);
    }
    return rotation;
  }

  async familyOf(token: string | undefined): Promise<string | null> {
    if (!token) return null;
    const row = await this.prisma.refreshToken.findUnique({ where: { tokenHash: RefreshTokenService.hash(token) } });
    return row && !row.revokedAt ? row.familyId : null;
  }

  listActive(userId: string) {
    return this.prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: this.clock.now() } },
      orderBy: { lastUsedAt: 'desc' },
    });
  }

  async revokeSession(userId: string, familyId: string): Promise<boolean> {
    const result = await this.prisma.refreshToken.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: this.clock.now() },
    });
    return result.count > 0;
  }

  async revokeOthers(userId: string, keepFamilyId: string | null): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null, ...(keepFamilyId ? { familyId: { not: keepFamilyId } } : {}) },
      data: { revokedAt: this.clock.now() },
    });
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
