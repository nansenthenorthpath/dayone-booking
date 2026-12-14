import { Injectable } from '@nestjs/common';
import { Prisma, Resource } from '@prisma/client';
import { BookingRepository } from '../bookings/booking.repository';
import { AuthUser } from '../common/decorators/auth.decorators';
import { AppException } from '../common/errors/app.exception';
import { SlotEventsService } from '../events/slot-events.service';
import { Clock } from '../infrastructure/clock/clock';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { lockResourceForUpdate } from '../infrastructure/database/row-locks';
import { TransactionRunner } from '../infrastructure/database/transaction-runner';
import { CreateResourceDto, ListResourcesQueryDto, UpdateResourceDto } from './dto/resource.dto';
import { ResourcePolicy } from './resource.policy';
import { parseWorkingHours } from './working-hours';

@Injectable()
export class ResourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TransactionRunner,
    private readonly bookings: BookingRepository,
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
    return this.transactions.run(async ({ tx, audit }) => {
      const resource = await tx.resource.create({
        data: { name: dto.name, type: dto.type, capacity: dto.capacity, timezone: dto.timezone, ...hours },
      });
      await audit({ type: 'RESOURCE_CREATED', actorId: actor.id, resourceId: resource.id, name: resource.name });
      return resource;
    });
  }

  async update(actor: AuthUser, id: string, dto: UpdateResourceDto): Promise<Resource> {
    const hours = dto.workingHours ? parseWorkingHours(dto.workingHours) : {};

    const updated = await this.transactions.run(async ({ tx, audit }) => {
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

      const changes = {
        name: dto.name,
        type: dto.type,
        capacity: dto.capacity,
        timezone: dto.timezone,
        isActive: dto.isActive,
        workingHours: dto.workingHours && { start: dto.workingHours.start, end: dto.workingHours.end },
      };
      if (current.isActive && dto.isActive === false) {
        const cancelledBookingIds = await this.bookings.cancelUpcomingForResource(tx, id, this.clock.now());
        for (const bookingId of cancelledBookingIds) {
          await audit({ type: 'BOOKING_CANCELLED', actorId: actor.id, bookingId, reason: 'RESOURCE_DEACTIVATED' });
        }
        await audit({ type: 'RESOURCE_DEACTIVATED', actorId: actor.id, resourceId: id, changes, cancelledBookingIds });
      } else {
        await audit({ type: 'RESOURCE_UPDATED', actorId: actor.id, resourceId: id, changes });
      }
      return resource;
    });

    this.events.publish(id);
    return updated;
  }
}
