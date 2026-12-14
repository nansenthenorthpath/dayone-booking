import type { Slot } from '@task-manager/api-types';
import { DateTime } from 'luxon';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import { t } from '../../shared/i18n';
import { cn } from '../../shared/lib/cn';
import { checkRange, type SlotRange } from './useSlotSelection';

export interface OwnBooking {
  startAt: string;
  endAt: string;
  title: string;
}

interface Props {
  slots: Slot[];
  timezone: string;
  now: number;
  range: SlotRange | null;
  anchor: number | null;
  maxSlots: number;
  own: OwnBooking[];
  conflictAt?: number | null;
  onPick: (index: number, byPointer?: boolean) => void;
  onBlocked: (index: number) => void;
  onExtend: (from: number, to: number) => void;
  onSelect: (from: number, to: number, byPointer?: boolean) => void;
  onOpen: () => void;
  onClear: () => void;
}

type State = 'past' | 'booked' | 'mine' | 'free';

const STATE_TEXT: Record<State, string> = { past: 'in the past', booked: 'booked', mine: 'your booking', free: 'free' };

export function DayGrid({
  slots,
  timezone,
  now,
  range,
  anchor,
  maxSlots,
  own,
  onPick,
  onBlocked,
  onExtend,
  onSelect,
  onOpen,
  onClear,
}: Props) {
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const firstFree = slots.findIndex((slot) => slot.available);
  const [focused, setFocused] = useState(() => (firstFree >= 0 ? firstFree : 0));
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);

  const info = useMemo(
    () =>
      slots.map((slot) => {
        const start = new Date(slot.startAt).getTime();
        const mine = own.find((b) => new Date(b.startAt).getTime() <= start && new Date(b.endAt).getTime() > start);
        const state: State = start <= now ? 'past' : slot.available ? 'free' : mine ? 'mine' : 'booked';
        const local = DateTime.fromISO(slot.startAt, { zone: timezone });
        return { state, mine, local, label: local.toFormat('HH:mm') };
      }),
    [slots, own, now, timezone],
  );

  const nowIndex = slots.findIndex((slot) => new Date(slot.startAt).getTime() <= now && new Date(slot.endAt).getTime() > now);
  const preview = drag ? { from: Math.min(drag.from, drag.to), to: Math.max(drag.from, drag.to) } : range;
  const reachable = (index: number) => anchor === null || checkRange(slots, anchor, index, maxSlots) === null;

  const focusIndex = (index: number) => {
    const target = Math.max(0, Math.min(slots.length - 1, index));
    setFocused(target);
    buttons.current.get(target)?.focus();
    return target;
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    if (event.key === 'Escape') return onClear();
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (range && anchor === null) onOpen();
      else if (info[index]?.state === 'free') onPick(index);
      return;
    }
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const moved = focusIndex(index + step);
    if (event.shiftKey && moved !== index) onExtend(index, moved);
  };

  const endDrag = () => {
    if (!drag) return;
    const { from, to } = drag;
    setDrag(null);
    if (from !== to) onSelect(from, to, true);
  };

  const duration = preview ? (preview.to - preview.from + 1) * 15 : 0;
  const lastSlot = preview ? slots[preview.to] : undefined;
  const label =
    preview && slots[preview.from] && lastSlot
      ? `${info[preview.from]?.label}–${DateTime.fromISO(lastSlot.endAt, { zone: timezone }).toFormat('HH:mm')} · ${Math.floor(duration / 60) ? `${Math.floor(duration / 60)} h ` : ''}${duration % 60 ? `${duration % 60} min` : ''}`.trim()
      : null;

  return (
    <div className="relative flex flex-col" onPointerUp={endDrag} onPointerLeave={() => setDrag(null)}>
      <div className="sticky top-14 z-10 mb-2 h-6 self-start" aria-live="polite">
        {label && <span className="inline-block rounded-sm bg-fg px-2 py-1 font-mono text-xs leading-4 text-(--surface)">{label}</span>}
      </div>
      <div
        role="grid"
        aria-label={t('Time slots')}
        aria-multiselectable="true"
        aria-describedby="day-grid-help"
        className="flex flex-col select-none"
      >
        <p id="day-grid-help" className="sr-only">
          {t('Arrow keys move, Enter chooses start and end, Shift with arrows extends, Escape clears.')}
        </p>
        {info.map((cell, index) => {
          const slot = slots[index];
          if (!slot) return null;
          const inRange = preview !== null && index >= preview.from && index <= preview.to;
          const hour = cell.local.minute === 0;
          const prev = info[index - 1];
          const dayChange = !prev || prev.local.toFormat('yyyy-LL-dd') !== cell.local.toFormat('yyyy-LL-dd');
          const disabled = cell.state !== 'free';
          const runStart = disabled && (prev?.state !== cell.state || prev?.mine !== cell.mine);
          return (
            <div key={slot.startAt} role="row">
              {dayChange && info.some((c) => c.local.day !== cell.local.day) && (
                <div className="mt-3 mb-1 text-xs font-medium text-accent">{cell.local.toFormat('cccc d LLLL')}</div>
              )}
              <div className="relative flex h-5 items-stretch">
                {index === nowIndex && (
                  <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center">
                    <span className="-ml-1 size-2 rounded-full bg-danger" />
                    <span className="h-px flex-1 bg-danger" />
                  </span>
                )}
                <span role="rowheader" className="w-12 shrink-0 pr-2 text-right font-mono text-xs leading-5 text-(--fg-subtle)">
                  {hour ? cell.label : ''}
                </span>
                <div role="gridcell" aria-selected={inRange} className="flex-1">
                  <button
                    ref={(node) => {
                      if (node) buttons.current.set(index, node);
                      else buttons.current.delete(index);
                    }}
                    type="button"
                    tabIndex={index === focused ? 0 : -1}
                    aria-disabled={disabled}
                    aria-label={`${cell.label}, ${STATE_TEXT[cell.state]}${inRange ? ', selected' : ''}`}
                    className={cn(
                      'h-full w-full border-t px-2 text-left text-xs',
                      hour ? 'border-t-(--line-strong)' : 'border-t-(--line)',
                      cell.state === 'free' &&
                        'group cursor-pointer text-transparent hover:bg-accent-soft hover:text-accent focus-visible:text-accent',
                      cell.state === 'past' && 'cursor-not-allowed opacity-50',
                      cell.state === 'booked' && 'cursor-not-allowed border-t-transparent bg-muted text-fg-muted',
                      cell.state === 'mine' && 'cursor-not-allowed border-l-[3px] border-l-accent bg-accent-soft text-accent',
                      cell.state === 'free' && !inRange && !reachable(index) && 'opacity-40',
                      inRange && 'bg-accent text-(--accent-contrast) hover:bg-accent',
                    )}
                    onFocus={() => setFocused(index)}
                    onPointerDown={(event) => {
                      if (disabled || event.pointerType === 'touch') return;
                      setDrag({ from: index, to: index });
                    }}
                    onPointerEnter={() => drag && info[index]?.state === 'free' && setDrag({ from: drag.from, to: index })}
                    onClick={(event) => {
                      if (disabled) {
                        onBlocked(index);
                        return;
                      }
                      if (event.shiftKey && range) onExtend(range.from, index);
                      else if (!drag || drag.from === drag.to) onPick(index, true);
                    }}
                    onKeyDown={(event) => onKeyDown(event, index)}
                  >
                    {runStart
                      ? (cell.mine?.title ?? t('Booked'))
                      : inRange
                        ? index === preview?.from
                          ? t('Selected')
                          : ''
                        : cell.state === 'free'
                          ? `${cell.label} · Select`
                          : ''}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function GridLegend() {
  const chip = 'inline-block size-3 rounded-sm border';
  return (
    <div className="flex flex-wrap gap-4 text-xs text-fg-muted" aria-hidden>
      <span className="inline-flex items-center gap-1.5">
        <i className={cn(chip, 'border-(--line-strong) bg-surface')} /> Available
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={cn(chip, 'border-accent bg-accent')} /> Selected
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={cn(chip, 'border-line bg-muted')} /> Booked
      </span>
      <span className="inline-flex items-center gap-1.5">
        <i className={cn(chip, 'border-accent bg-accent-soft')} /> Your booking
      </span>
    </div>
  );
}
