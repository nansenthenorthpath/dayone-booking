import { Resource } from '@prisma/client';
import { minutesToClock } from '@task-manager/shared';
import { ResourceDto } from './dto/resource.dto';

export const toResourceDto = (r: Resource): ResourceDto => ({
  id: r.id,
  name: r.name,
  type: r.type,
  capacity: r.capacity,
  isActive: r.isActive,
  timezone: r.timezone,
  workingHours: { start: minutesToClock(r.workStartMinute), end: minutesToClock(r.workEndMinute) },
});
