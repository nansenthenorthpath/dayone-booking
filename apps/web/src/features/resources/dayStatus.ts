import type { Slot } from '@task-manager/api-types';
import { DateTime } from 'luxon';

export type DayStatus =
  | { kind: 'loading' }
  | { kind: 'now'; until: string; freeMinutes: number }
  | { kind: 'later'; from: string; freeMinutes: number }
  | { kind: 'full' };

const SLOT_MINUTES = 15;

export function dayStatus(slots: readonly Slot[] | undefined, nowMs: number, timezone: string): DayStatus {
  if (!slots) return { kind: 'loading' };
  const hhmm = (iso: string) => DateTime.fromISO(iso, { zone: timezone }).toFormat('HH:mm');
  const future = slots
    .map((slot, index) => ({ slot, index }))
    .filter(({ slot }) => new Date(slot.startAt).getTime() > nowMs && slot.available);
  const first = future[0];
  if (!first) return { kind: 'full' };
  const freeMinutes = future.length * SLOT_MINUTES;
  const soon = new Date(first.slot.startAt).getTime() - nowMs <= SLOT_MINUTES * 60_000;
  if (!soon) return { kind: 'later', from: hhmm(first.slot.startAt), freeMinutes };
  let end = first.index;
  while (slots[end + 1]?.available) end += 1;
  return { kind: 'now', until: hhmm(slots[end]?.endAt ?? first.slot.endAt), freeMinutes };
}

export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}
