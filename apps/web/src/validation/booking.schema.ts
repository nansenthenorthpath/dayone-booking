import { BOOKING_RULES, checkBookingWindow, ERROR_CODES, type WorkingHours } from '@task-manager/shared';
import { z } from 'zod';

const END_FIELD_CODES: string[] = [ERROR_CODES.BOOKING_INVALID_INTERVAL, ERROR_CODES.BOOKING_INVALID_DURATION, ERROR_CODES.BOOKING_TOO_FAR];

const interval = z.object({
  startAt: z.string().datetime({ message: 'Choose a start time' }),
  endAt: z.string().datetime({ message: 'Choose an end time' }),
});

function withBookingRules<S extends z.ZodType<{ startAt: string; endAt: string }>>(schema: S, hours: WorkingHours) {
  return schema.superRefine(({ startAt, endAt }, ctx) => {
    const violation = checkBookingWindow({ startAt: new Date(startAt), endAt: new Date(endAt) }, new Date(), hours);
    if (violation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: violation.message,
        path: [END_FIELD_CODES.includes(violation.code) ? 'endAt' : 'startAt'],
      });
    }
  });
}

const title = z.string().trim().min(1, 'Title is required').max(200, 'Title is too long');

export const createBookingSchema = (hours: WorkingHours) => withBookingRules(interval.extend({ title }), hours);
export const rescheduleSchema = (hours: WorkingHours) => withBookingRules(interval, hours);

export type CreateBookingValues = z.infer<ReturnType<typeof createBookingSchema>>;
export type RescheduleValues = z.infer<ReturnType<typeof rescheduleSchema>>;

export const MAX_SLOTS_PER_BOOKING = BOOKING_RULES.maxDurationMinutes / BOOKING_RULES.stepMinutes;
