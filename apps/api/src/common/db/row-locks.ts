import { Tx } from '../../prisma/prisma.service';

/** Serialises every booking-related write of one user (limit check, idempotency, reschedule). */
export async function lockUser(tx: Tx, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

/** Shared lock: bookings may be created concurrently, but not while the resource is being modified. */
export async function lockResourceForBooking(tx: Tx, resourceId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM resources WHERE id = ${resourceId}::uuid FOR SHARE`;
}

export async function lockResourceForUpdate(tx: Tx, resourceId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM resources WHERE id = ${resourceId}::uuid FOR UPDATE`;
}

export async function lockBooking(tx: Tx, bookingId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId}::uuid FOR UPDATE`;
}
