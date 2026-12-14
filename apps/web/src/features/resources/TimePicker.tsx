import type { Slot } from '@task-manager/api-types';
import { useMemo, useState } from 'react';
import { t } from '../../shared/i18n';
import { cn } from '../../shared/lib/cn';
import { formatTime } from '../../shared/lib/time';

const DURATIONS = [1, 2, 3, 4, 6, 8, 12, 16];

const durationLabel = (slots: number): string => {
  const minutes = slots * 15;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} ${t('min')}` : m === 0 ? `${h} ${t('h')}` : `${h} ${t('h')} ${m} ${t('min')}`;
};

export const freeRun = (slots: readonly Slot[], from: number, limit: number): number => {
  let n = 0;
  while (n < limit && slots[from + n]?.available) n += 1;
  return n;
};

export const nextFree = (slots: readonly Slot[], after: number, now: number): number =>
  slots.findIndex((slot, index) => index > after && slot.available && new Date(slot.startAt).getTime() > now);

interface Props {
  slots: readonly Slot[];
  timezone: string;
  now: number;
  range: { from: number; to: number } | null;
  maxSlots: number;
  onSelect: (from: number, to: number) => void;
}

export function TimePicker({ slots, timezone, now, range, maxSlots, onSelect }: Props) {
  const [duration, setDuration] = useState(4);
  const start = range?.from ?? null;
  const upcoming = useMemo(
    () => slots.map((slot, index) => ({ slot, index })).filter(({ slot }) => new Date(slot.startAt).getTime() > now),
    [slots, now],
  );
  const run = start === null ? 0 : freeRun(slots, start, maxSlots);
  const length = range ? range.to - range.from + 1 : duration;
  const firstFree = nextFree(slots, -1, now);

  if (upcoming.length === 0) return null;

  const chooseStart = (index: number) => {
    const fit = Math.min(duration, freeRun(slots, index, maxSlots));
    onSelect(index, index + fit - 1);
  };

  const chooseDuration = (count: number) => {
    setDuration(count);
    if (start !== null) onSelect(start, start + count - 1);
  };

  const chip =
    'rounded-sm border px-2 py-1 font-mono text-xs transition-colors pointer-coarse:min-h-11 disabled:cursor-not-allowed disabled:text-(--fg-subtle) disabled:line-through disabled:opacity-60';

  return (
    <div className="flex flex-col gap-3 glass rounded-lg p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{t('Start time')}</h3>
        {firstFree >= 0 && (
          <button type="button" className="text-xs text-accent hover:underline" onClick={() => chooseStart(firstFree)}>
            {t('Earliest free')}: {formatTime(slots[firstFree]?.startAt ?? '', timezone)}
          </button>
        )}
      </div>
      <div role="group" aria-label={t('Start time')} className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">
        {upcoming.map(({ slot, index }) => (
          <button
            key={slot.startAt}
            type="button"
            disabled={!slot.available}
            aria-pressed={start === index}
            title={slot.available ? undefined : t('Booked')}
            className={cn(
              chip,
              'border-line hover:bg-accent-soft',
              start === index && 'border-accent bg-accent text-(--accent-contrast) hover:bg-accent',
            )}
            onClick={() => chooseStart(index)}
          >
            {formatTime(slot.startAt, timezone)}
          </button>
        ))}
      </div>
      <h3 className="text-sm font-medium">{t('Duration')}</h3>
      <div role="group" aria-label={t('Duration')} className="flex flex-wrap gap-1">
        {DURATIONS.filter((count) => count <= maxSlots).map((count) => {
          const blocked = start !== null && count > run;
          return (
            <button
              key={count}
              type="button"
              disabled={blocked}
              aria-pressed={length === count && start !== null}
              title={blocked ? `${t('Free until')} ${formatTime(slots[(start ?? 0) + run - 1]?.endAt ?? '', timezone)}` : undefined}
              className={cn(
                chip,
                'border-line hover:bg-accent-soft',
                start !== null && length === count && 'border-accent bg-accent text-(--accent-contrast) hover:bg-accent',
              )}
              onClick={() => chooseDuration(count)}
            >
              {durationLabel(count)}
            </button>
          );
        })}
      </div>
      {start !== null && run < maxSlots && (
        <p className="text-xs text-(--fg-subtle)">
          {t('Free until')} {formatTime(slots[start + run - 1]?.endAt ?? '', timezone)}
        </p>
      )}
    </div>
  );
}
