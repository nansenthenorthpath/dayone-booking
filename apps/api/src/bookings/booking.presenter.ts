import { Prisma } from '@prisma/client';
import { BOOKING_STATUSES } from '@task-manager/shared';
import { z } from 'zod';
import { BookingDto } from './dto/booking.dto';

export const bookingInclude = {
  resource: { select: { name: true } },
  user: { select: { email: true } },
} satisfies Prisma.BookingInclude;

export type BookingWithRelations = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

export const toBookingDto = (b: BookingWithRelations): BookingDto => ({
  id: b.id,
  resourceId: b.resourceId,
  resourceName: b.resource.name,
  userId: b.userId,
  userEmail: b.user.email,
  startAt: b.startAt,
  endAt: b.endAt,
  status: b.status,
  title: b.title,
  createdAt: b.createdAt,
});

export const bookingJsonSchema = z.object({
  id: z.string(),
  resourceId: z.string(),
  resourceName: z.string(),
  userId: z.string(),
  userEmail: z.string(),
  startAt: z.string(),
  endAt: z.string(),
  status: z.enum(BOOKING_STATUSES),
  title: z.string(),
  createdAt: z.string(),
});

export type BookingJson = z.infer<typeof bookingJsonSchema>;

export const toBookingJson = (b: BookingWithRelations): BookingJson => ({
  ...toBookingDto(b),
  startAt: b.startAt.toISOString(),
  endAt: b.endAt.toISOString(),
  createdAt: b.createdAt.toISOString(),
});
