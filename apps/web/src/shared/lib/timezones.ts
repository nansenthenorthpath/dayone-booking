import { DateTime } from 'luxon';
import { zoneName } from './time';

export interface ZoneOption {
  value: string;
  label: string;
}

export interface ZoneGroup {
  region: string;
  zones: ZoneOption[];
}

const city = (zone: string) => zone.split('/').slice(1).join(' / ').replaceAll('_', ' ');

export function timezoneGroups(include: readonly string[] = []): ZoneGroup[] {
  const now = DateTime.now();
  const all = new Set(Intl.supportedValuesOf('timeZone').map(zoneName));
  include.map(zoneName).forEach((zone) => all.add(zone));
  all.add('UTC');

  const groups = new Map<string, ZoneOption[]>();
  for (const zone of [...all].sort()) {
    const region = zone.includes('/') ? (zone.split('/')[0] ?? 'Other') : 'UTC';
    const offset = now.setZone(zone).toFormat('ZZ');
    const label = `${zone === 'UTC' ? 'UTC' : city(zone)} (UTC${offset})`;
    groups.set(region, [...(groups.get(region) ?? []), { value: zone, label }]);
  }
  return [...groups.entries()].map(([region, zones]) => ({ region, zones }));
}
