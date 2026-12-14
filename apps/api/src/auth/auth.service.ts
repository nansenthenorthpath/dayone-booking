import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { TransactionRunner } from '../infrastructure/database/transaction-runner';
import { UserDto } from '../users/dto/user.dto';
import { toUserDto } from '../users/user.presenter';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { PasswordHasher } from './password-hasher';
import { RefreshTokenService } from './refresh-token.service';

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

  async register(dto: RegisterDto): Promise<Session> {
    if (await this.users.findByEmail(dto.email)) {
      throw AppException.conflict('EMAIL_TAKEN', 'A user with this email already exists');
    }
    const passwordHash = await this.passwords.hash(dto.password);

    const { user, refreshToken } = await this.transactions.run(async ({ tx, audit }) => {
      const created = await this.users.create(tx, { email: dto.email, passwordHash, timezone: dto.timezone });
      await audit({ type: 'USER_REGISTERED', userId: created.id });
      return { user: created, refreshToken: await this.refreshTokens.issue(tx, created.id) };
    });
    return this.buildSession(user, refreshToken);
  }

  async login(dto: LoginDto): Promise<Session> {
    const user = await this.users.findByEmail(dto.email);
    const passwordOk = await this.passwords.verify(dto.password, user?.passwordHash);
    if (!user || !passwordOk) {
      throw AppException.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
    }
    if (this.passwords.needsRehash(user.passwordHash)) {
      await this.users.updatePasswordHash(user.id, await this.passwords.hash(dto.password));
    }
    const refreshToken = await this.refreshTokens.issue(this.prisma, user.id);
    return this.buildSession(user, refreshToken);
  }

  async refresh(refreshToken: string | undefined): Promise<Session> {
    if (!refreshToken) throw AppException.unauthorized('REFRESH_TOKEN_INVALID', 'Missing refresh token');

    const rotation = await this.refreshTokens.rotate(refreshToken);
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

  async logoutAll(userId: string): Promise<void> {
    await this.refreshTokens.revokeAllForUser(userId);
  }

  private async buildSession(user: User, refreshToken: string): Promise<Session> {
    const accessToken = await this.jwt.signAsync({ sub: user.id, email: user.email, role: user.role });
    return { accessToken, refreshToken, user: toUserDto(user) };
  }
}
