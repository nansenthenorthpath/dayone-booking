import { Injectable } from '@nestjs/common';
import { AuditEvent, toAuditEntry } from '../../audit/audit-events';
import { Clock } from '../clock/clock';
import { PrismaService, Tx } from './prisma.service';

export interface UnitOfWork {
  readonly tx: Tx;
  audit(event: AuditEvent): Promise<void>;
}

@Injectable()
export class TransactionRunner {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
  ) {}

  run<T>(work: (uow: UnitOfWork) => Promise<T>): Promise<T> {
    return this.prisma.$transaction((tx) => work({ tx, audit: (event) => this.writeAudit(tx, event) }));
  }

  private async writeAudit(tx: Tx, event: AuditEvent): Promise<void> {
    await tx.auditLog.create({ data: { ...toAuditEntry(event), createdAt: this.clock.now() } });
  }
}
