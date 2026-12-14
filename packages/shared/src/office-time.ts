import { DateTime } from 'luxon';

export interface WorkingHours {
  timezone: string;
  startMinute: number;
  endMinute: number;
}

export const MINUTES_PER_DAY = 1440;

export function isValidTimezone(zone: string): boolean {
  return DateTime.local().setZone(zone).isValid;
}

export function minutesToClock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function clockToMinutes(clock: string): number {
  const [h = Number.NaN, m = Number.NaN] = clock.split(':').map(Number);
  return h * 60 + m;
}

export function minuteOfDay(date: Date, timezone: string): number {
  const local = DateTime.fromJSDate(date, { zone: timezone });
  return local.hour * 60 + local.minute;
}

export function isWithinWorkingHours(startAt: Date, endAt: Date, hours: WorkingHours): boolean {
  const start = DateTime.fromJSDate(startAt, { zone: hours.timezone });
  const end = DateTime.fromJSDate(endAt, { zone: hours.timezone });
  const startMinute = start.hour * 60 + start.minute;
  if (startMinute < hours.startMinute) return false;
  if (start.hasSame(end, 'day')) {
    return end.hour * 60 + end.minute <= hours.endMinute;
  }
  const endsAtNextMidnight = end.hour === 0 && end.minute === 0 && end.startOf('day').equals(start.plus({ days: 1 }).startOf('day'));
  return endsAtNextMidnight && hours.endMinute === MINUTES_PER_DAY;
}

/** Wall-clock instants of every working-hours slot boundary for a calendar day in the office zone. */
export function daySlotStarts(date: string, hours: WorkingHours, stepMinutes: number): Date[] {
  const day = DateTime.fromISO(date, { zone: hours.timezone }).startOf('day');
  const slots: Date[] = [];
  for (let minute = hours.startMinute; minute + stepMinutes <= hours.endMinute; minute += stepMinutes) {
    const slot = day.set({ hour: Math.floor(minute / 60), minute: minute % 60 });
    if (slot.isValid) slots.push(slot.toJSDate());
  }
  return slots;
}

export function formatInZone(date: Date, timezone: string): string {
  return DateTime.fromJSDate(date, { zone: timezone }).toFormat('yyyy-LL-dd HH:mm');
}
