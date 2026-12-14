import { Injectable } from '@nestjs/common';
import { Prisma, Resource } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';
import { SlotEventsService } from '../events/slot-events.service';
import { Clock } from '../infrastructure/clock/clock';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { lockResourceForUpdate } from '../infrastructure/database/row-locks';
import { CreateResourceDto, ListResourcesQueryDto, UpdateResourceDto } from './dto/resource.dto';
import { ResourcePolicy } from './resource.policy';
import { parseWorkingHours } from './working-hours';

@Injectable()
export class ResourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly events: SlotEventsService,
    private readonly clock: Clock,
    private readonly policy: ResourcePolicy,
  ) {}

  list(actor: AuthUser, query: ListResourcesQueryDto): Promise<Resource[]> {
    const where: Prisma.ResourceWhereInput = {
      ...(query.type && { type: query.type }),
      ...(query.search && { name: { contains: query.search, mode: 'insensitive' } }),
      ...(!this.policy.canSeeInactive(actor, query.includeInactive) && { isActive: true }),
    };
    return this.prisma.resource.findMany({ where, orderBy: [{ type: 'asc' }, { name: 'asc' }] });
  }

  async getOrThrow(id: string): Promise<Resource> {
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw AppException.notFound('Resource not found');
    return resource;
  }

  async create(actor: AuthUser, dto: CreateResourceDto): Promise<Resource> {
    const hours = parseWorkingHours(dto.workingHours);
    return this.prisma.$transaction(async (tx) => {
      const resource = await tx.resource.create({
        data: { name: dto.name, type: dto.type, capacity: dto.capacity, timezone: dto.timezone, ...hours },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'RESOURCE_CREATED',
        entity: 'Resource',
        entityId: resource.id,
        payload: { name: resource.name },
      });
      return resource;
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateResourceDto): Promise<Resource> {
    const hours = dto.workingHours ? parseWorkingHours(dto.workingHours) : {};

    const updated = await this.prisma.$transaction(async (tx) => {
      await lockResourceForUpdate(tx, id);
      const current = await tx.resource.findUnique({ where: { id } });
      if (!current) throw AppException.notFound('Resource not found');

      const resource = await tx.resource.update({
        where: { id },
        data: {
          name: dto.name,
          type: dto.type,
          capacity: dto.capacity,
          timezone: dto.timezone,
          isActive: dto.isActive,
          ...hours,
        },
      });

      const deactivated = current.isActive && dto.isActive === false;
      const cancelledIds = deactivated ? await this.cancelFutureBookings(tx, actor, id) : [];
      await this.audit.record(tx, {
        actorId: actor.id,
        action: deactivated ? 'RESOURCE_DEACTIVATED' : 'RESOURCE_UPDATED',
        entity: 'Resource',
        entityId: id,
        payload: { changes: JSON.parse(JSON.stringify(dto)), cancelledBookingIds: cancelledIds },
      });
      return resource;
    });

    this.events.publish(id);
    return updated;
  }

  private async cancelFutureBookings(tx: Prisma.TransactionClient, actor: AuthUser, resourceId: string): Promise<string[]> {
    const future = await tx.booking.findMany({
      where: { resourceId, status: 'ACTIVE', startAt: { gt: this.clock.now() } },
      select: { id: true },
    });
    const ids = future.map((b) => b.id);
    if (ids.length === 0) return ids;

    await tx.booking.updateMany({ where: { id: { in: ids } }, data: { status: 'CANCELLED' } });
    for (const bookingId of ids) {
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'BOOKING_CANCELLED',
        entity: 'Booking',
        entityId: bookingId,
        payload: { reason: 'RESOURCE_DEACTIVATED' },
      });
    }
    return ids;
  }
}
