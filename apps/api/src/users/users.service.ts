import { Injectable } from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { PrismaService, Tx } from '../infrastructure/database/prisma.service';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  async updatePasswordHash(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
  }

  async updateTimezone(id: string, timezone: string): Promise<User> {
    return this.prisma.user.update({ where: { id }, data: { timezone } });
  }

  create(tx: Tx, data: { email: string; passwordHash: string; timezone: string; role?: Role }): Promise<User> {
    return tx.user.create({ data });
  }
}
