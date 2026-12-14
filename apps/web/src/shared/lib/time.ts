import { DateTime } from 'luxon';

const ZONE_ALIASES: Record<string, string> = { 'Europe/Kiev': 'Europe/Kyiv' };

export const zoneName = (timezone: string): string => ZONE_ALIASES[timezone] ?? timezone;

export const browserTimezone = (): string => zoneName(Intl.DateTimeFormat().resolvedOptions().timeZone);

export const formatTime = (iso: string, timezone: string): string => DateTime.fromISO(iso, { zone: timezone }).toFormat('HH:mm');

export const formatDateTime = (iso: string, timezone: string): string =>
  DateTime.fromISO(iso, { zone: timezone }).toFormat('ccc d LLL, HH:mm');

export const formatRange = (startIso: string, endIso: string, timezone: string): string =>
  `${formatDateTime(startIso, timezone)} – ${formatTime(endIso, timezone)}`;

export function officeTimeHint(startIso: string, endIso: string, userTimezone: string, officeTimezone: string): string | null {
  const start = DateTime.fromISO(startIso);
  if (start.setZone(userTimezone).offset === start.setZone(officeTimezone).offset) return null;
  return `Office time: ${formatTime(startIso, officeTimezone)}–${formatTime(endIso, officeTimezone)} (${zoneName(officeTimezone)})`;
}

export const localInputToIso = (value: string, timezone: string): string =>
  DateTime.fromISO(value, { zone: timezone }).toUTC().toISO() ?? '';

export const isoToLocalInput = (iso: string, timezone: string): string =>
  DateTime.fromISO(iso, { zone: timezone }).toFormat("yyyy-LL-dd'T'HH:mm");

export const todayIn = (timezone: string): string => DateTime.now().setZone(timezone).toISODate() ?? '';
