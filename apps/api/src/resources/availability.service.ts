import { Injectable } from '@nestjs/common';
import { BOOKING_RULES, MINUTE_MS, daySlotStarts } from '@task-manager/shared';
import { Clock } from '../infrastructure/clock/clock';
import { PrismaService } from '../infrastructure/database/prisma.service';
import { AvailabilityDto } from './dto/resource.dto';
import { toResourceDto } from './resource.presenter';
import { ResourcesService } from './resources.service';

const STEP_MS = BOOKING_RULES.stepMinutes * MINUTE_MS;
const MAX_BOOKING_MS = BOOKING_RULES.maxDurationMinutes * MINUTE_MS;

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly resources: ResourcesService,
    private readonly clock: Clock,
  ) {}

  async forDay(resourceId: string, date: string): Promise<AvailabilityDto> {
    const now = this.clock.now();
    const resource = await this.resources.getOrThrow(resourceId);
    const hours = { timezone: resource.timezone, startMinute: resource.workStartMinute, endMinute: resource.workEndMinute };
    const starts = daySlotStarts(date, hours, BOOKING_RULES.stepMinutes);

    const first = starts.at(0);
    const last = starts.at(-1);

    const booked =
      first && last
        ? await this.prisma.booking.findMany({
            where: {
              resourceId,
              status: 'ACTIVE',
              // The lower start bound is redundant for correctness (no booking lasts longer than the maximum)
              // but lets PostgreSQL do a tight range scan on (resource_id, start_at) instead of reading the resource's history.
              startAt: { gt: new Date(first.getTime() - MAX_BOOKING_MS), lt: new Date(last.getTime() + STEP_MS) },
              endAt: { gt: first },
            },
            select: { startAt: true, endAt: true },
          })
        : [];

    const slots = starts.map((start) => {
      const end = new Date(start.getTime() + STEP_MS);
      const taken = booked.some((b) => b.startAt < end && b.endAt > start);
      return { startAt: start, endAt: end, available: resource.isActive && !taken && start > now };
    });

    return {
      resourceId,
      date,
      timezone: resource.timezone,
      workingHours: toResourceDto(resource).workingHours,
      slots,
    };
  }
}
