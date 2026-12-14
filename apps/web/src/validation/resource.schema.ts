import { BOOKING_RULES, clockToMinutes, isValidTimezone, RESOURCE_TYPES } from '@task-manager/shared';
import { z } from 'zod';

const clock = (message: string) => z.string().regex(/^(([01]\d|2[0-3]):[0-5]\d|24:00)$/, message);

export const resourceSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(120),
    type: z.enum(RESOURCE_TYPES),
    capacity: z.coerce.number().int('Whole number').min(1, 'Capacity must be at least 1'),
    timezone: z.string().refine(isValidTimezone, 'Enter a valid IANA time zone, e.g. Europe/Kyiv'),
    start: clock('Use HH:mm'),
    end: clock('Use HH:mm (or 24:00)'),
  })
  .superRefine((value, ctx) => {
    const start = clockToMinutes(value.start);
    const end = clockToMinutes(value.end);
    if (Number.isNaN(start) || Number.isNaN(end)) return;
    if (start >= end) ctx.addIssue({ code: 'custom', path: ['end'], message: 'End must be after start' });
    const step = BOOKING_RULES.stepMinutes;
    if (start % step !== 0) ctx.addIssue({ code: 'custom', path: ['start'], message: `Use multiples of ${step} minutes` });
    if (end % step !== 0) ctx.addIssue({ code: 'custom', path: ['end'], message: `Use multiples of ${step} minutes` });
  });

export type ResourceFormValues = z.input<typeof resourceSchema>;
export type ResourceFormOutput = z.output<typeof resourceSchema>;
