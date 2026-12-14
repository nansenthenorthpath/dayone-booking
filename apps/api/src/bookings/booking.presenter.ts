import { Prisma } from '@prisma/client';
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
