import { Prisma } from '@prisma/client';
import { CancelReason, ResourceType } from '@task-manager/shared';

export interface BookingSnapshot {
  resourceId: string;
  startAt: Date;
  endAt: Date;
}

export type ResourceChanges = {
  name?: string;
  type?: ResourceType;
  capacity?: number;
  timezone?: string;
  isActive?: boolean;
  workingHours?: { start: string; end: string };
};

export type AuditEvent =
  | { type: 'USER_REGISTERED'; userId: string }
  | { type: 'RESOURCE_CREATED'; actorId: string; resourceId: string; name: string }
  | { type: 'RESOURCE_UPDATED'; actorId: string; resourceId: string; changes: ResourceChanges }
  | { type: 'RESOURCE_DEACTIVATED'; actorId: string; resourceId: string; changes: ResourceChanges; cancelledBookingIds: string[] }
  | { type: 'BOOKING_CREATED'; actorId: string; bookingId: string; booking: BookingSnapshot }
  | { type: 'BOOKING_RESCHEDULED'; actorId: string; bookingId: string; from: BookingSnapshot; to: BookingSnapshot }
  | { type: 'BOOKING_CANCELLED'; actorId: string; bookingId: string; reason: CancelReason };

export interface AuditEntry {
  actorId: string | null;
  action: AuditEvent['type'];
  entity: 'User' | 'Resource' | 'Booking';
  entityId: string;
  payload: Prisma.InputJsonObject;
}

const snapshot = (booking: BookingSnapshot) => ({
  resourceId: booking.resourceId,
  startAt: booking.startAt.toISOString(),
  endAt: booking.endAt.toISOString(),
});

const definedChanges = (changes: ResourceChanges): Prisma.InputJsonObject =>
  Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));

export function toAuditEntry(event: AuditEvent): AuditEntry {
  switch (event.type) {
    case 'USER_REGISTERED':
      return { actorId: event.userId, action: event.type, entity: 'User', entityId: event.userId, payload: {} };
    case 'RESOURCE_CREATED':
      return { actorId: event.actorId, action: event.type, entity: 'Resource', entityId: event.resourceId, payload: { name: event.name } };
    case 'RESOURCE_UPDATED':
      return {
        actorId: event.actorId,
        action: event.type,
        entity: 'Resource',
        entityId: event.resourceId,
        payload: { changes: definedChanges(event.changes) },
      };
    case 'RESOURCE_DEACTIVATED':
      return {
        actorId: event.actorId,
        action: event.type,
        entity: 'Resource',
        entityId: event.resourceId,
        payload: { changes: definedChanges(event.changes), cancelledBookingIds: event.cancelledBookingIds },
      };
    case 'BOOKING_CREATED':
      return { actorId: event.actorId, action: event.type, entity: 'Booking', entityId: event.bookingId, payload: snapshot(event.booking) };
    case 'BOOKING_RESCHEDULED':
      return {
        actorId: event.actorId,
        action: event.type,
        entity: 'Booking',
        entityId: event.bookingId,
        payload: { from: snapshot(event.from), to: snapshot(event.to) },
      };
    case 'BOOKING_CANCELLED':
      return {
        actorId: event.actorId,
        action: event.type,
        entity: 'Booking',
        entityId: event.bookingId,
        payload: { reason: event.reason },
      };
  }
}
