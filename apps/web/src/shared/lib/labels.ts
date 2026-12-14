import type { ResourceType } from '@task-manager/shared';
import type { BadgeTone } from '../ui/Badge';

export const RESOURCE_TYPE_LABEL: Record<ResourceType, string> = {
  ROOM: 'Room',
  DESK: 'Desk',
  EQUIPMENT: 'Equipment',
};

interface StatusSubject {
  status: 'ACTIVE' | 'CANCELLED';
  startAt: string;
  endAt: string;
}

export function bookingStatus(booking: StatusSubject, now: number, pending = false): { label: string; tone: BadgeTone } {
  if (pending) return { label: 'Saving…', tone: 'neutral' };
  if (booking.status === 'CANCELLED') return { label: 'Cancelled', tone: 'danger' };
  if (new Date(booking.endAt).getTime() <= now) return { label: 'Past', tone: 'neutral' };
  if (new Date(booking.startAt).getTime() <= now) return { label: 'In progress', tone: 'warning' };
  return { label: 'Upcoming', tone: 'success' };
}
