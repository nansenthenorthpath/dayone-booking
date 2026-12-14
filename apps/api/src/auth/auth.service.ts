import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { TransactionRunner } from '../infrastructure/database/transaction-runner';
import { UserDto } from '../users/dto/user.dto';
import { toUserDto } from '../users/user.presenter';
import { UsersService } from '../users/users.service';
import { ChangePasswordDto, LoginDto, RegisterDto } from './dto/auth.dto';
import { PasswordHasher } from './password-hasher';
import { DeviceInfo, RefreshTokenService } from './refresh-token.service';

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  ip: string | null;
  signedInAt: string;
  lastUsedAt: string;
  current: boolean;
}

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: UserDto;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TransactionRunner,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokenService,
    private readonly passwords: PasswordHasher,
  ) {}

  async register(dto: RegisterDto, device: DeviceInfo): Promise<Session> {
    if (await this.users.findByEmail(dto.email)) {
      throw AppException.conflict('EMAIL_TAKEN', 'A user with this email already exists');
    }
    const passwordHash = await this.passwords.hash(dto.password);

    const { user, refreshToken } = await this.transactions.run(async ({ tx, audit }) => {
      const created = await this.users.create(tx, { email: dto.email, passwordHash, timezone: dto.timezone });
      await audit({ type: 'USER_REGISTERED', userId: created.id });
      return { user: created, refreshToken: await this.refreshTokens.issue(tx, created.id, device) };
    });
    return this.buildSession(user, refreshToken);
  }

  async login(dto: LoginDto, device: DeviceInfo): Promise<Session> {
    const user = await this.users.findByEmail(dto.email);
    const passwordOk = await this.passwords.verify(dto.password, user?.passwordHash);
    if (!user || !passwordOk) {
      throw AppException.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
    }
    if (this.passwords.needsRehash(user.passwordHash)) {
      await this.users.updatePasswordHash(user.id, await this.passwords.hash(dto.password));
    }
    const refreshToken = await this.refreshTokens.issue(this.prisma, user.id, device);
    return this.buildSession(user, refreshToken);
  }

  async refresh(refreshToken: string | undefined, device: DeviceInfo): Promise<Session> {
    if (!refreshToken) throw AppException.unauthorized('REFRESH_TOKEN_INVALID', 'Missing refresh token');

    const rotation = await this.refreshTokens.rotate(refreshToken, device);
    switch (rotation.status) {
      case 'reused':
        throw AppException.unauthorized('REFRESH_TOKEN_REUSED', 'Refresh token reuse detected; all sessions were revoked');
      case 'invalid':
      case 'expired':
        throw AppException.unauthorized('REFRESH_TOKEN_INVALID', 'Refresh token is invalid or expired');
    }

    const user = await this.users.findById(rotation.userId);
    if (!user) throw AppException.unauthorized('REFRESH_TOKEN_INVALID', 'Refresh token is invalid or expired');
    return this.buildSession(user, rotation.token);
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (refreshToken) await this.refreshTokens.revokeByToken(refreshToken);
  }

  async listSessions(userId: string, currentToken: string | undefined): Promise<SessionInfo[]> {
    const [rows, currentFamily] = await Promise.all([this.refreshTokens.listActive(userId), this.refreshTokens.familyOf(currentToken)]);
    return rows.map((row) => ({
      id: row.familyId,
      userAgent: row.userAgent,
      ip: row.ip,
      signedInAt: row.signedInAt.toISOString(),
      lastUsedAt: row.lastUsedAt.toISOString(),
      current: row.familyId === currentFamily,
    }));
  }

  async revokeSession(userId: string, familyId: string, currentToken: string | undefined): Promise<{ wasCurrent: boolean }> {
    const currentFamily = await this.refreshTokens.familyOf(currentToken);
    if (!(await this.refreshTokens.revokeSession(userId, familyId))) throw AppException.notFound('Session not found');
    return { wasCurrent: currentFamily === familyId };
  }

  async changePassword(userId: string, currentToken: string | undefined, dto: ChangePasswordDto): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user || !(await this.passwords.verify(dto.currentPassword, user.passwordHash))) {
      throw AppException.badRequest('VALIDATION_FAILED', 'Current password is incorrect', [
        { field: 'currentPassword', messages: ['Current password is incorrect'] },
      ]);
    }
    await this.users.updatePasswordHash(userId, await this.passwords.hash(dto.newPassword));
    await this.refreshTokens.revokeOthers(userId, await this.refreshTokens.familyOf(currentToken));
  }

  async logoutAll(userId: string): Promise<void> {
    await this.refreshTokens.revokeAllForUser(userId);
  }

  private async buildSession(user: User, refreshToken: string): Promise<Session> {
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role });
    return { accessToken, refreshToken, user: toUserDto(user) };
  }
}
