export const BOOKING_RULES = {
  stepMinutes: 15,
  minDurationMinutes: 15,
  maxDurationMinutes: 240,
  maxHorizonDays: 30,
  maxActiveFutureBookings: 3,
  cancelCutoffMinutes: 15,
} as const;

export const IDEMPOTENCY_TTL_HOURS = 24;

export const ROLES = ['USER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const RESOURCE_TYPES = ['ROOM', 'DESK', 'EQUIPMENT'] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];

export const BOOKING_STATUSES = ['ACTIVE', 'CANCELLED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const CANCEL_REASONS = ['OWNER', 'ADMIN', 'RESOURCE_DEACTIVATED'] as const;
export type CancelReason = (typeof CANCEL_REASONS)[number];
