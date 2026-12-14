import type { Slot } from '@task-manager/api-types';
import { DateTime } from 'luxon';
import { type KeyboardEvent, useMemo, useRef, useState } from 'react';
import { cx } from '../../shared/lib/cx';
import { checkRange, type SlotRange } from './useSlotSelection';

interface Props {
  slots: Slot[];
  timezone: string;
  now: number;
  range: SlotRange | null;
  anchor: number | null;
  maxSlots: number;
  onPick: (index: number) => void;
  onExtend: (from: number, to: number) => void;
}

const COLUMNS = 4;
const MINUTES_PER_SLOT = 15;

interface Cell {
  index: number;
  slot: Slot;
  label: string;
}

interface Row {
  key: string;
  hour: string;
  day: string;
  cells: (Cell | null)[];
}

function buildRows(slots: Slot[], timezone: string): Row[] {
  const rows: Row[] = [];
  slots.forEach((slot, index) => {
    const local = DateTime.fromISO(slot.startAt, { zone: timezone });
    const key = local.toFormat('yyyy-LL-dd HH');
    let row = rows.at(-1);
    if (!row || row.key !== key) {
      row = { key, hour: local.toFormat('HH:00'), day: local.toFormat('cccc d LLLL'), cells: Array.from({ length: COLUMNS }, () => null) };
      rows.push(row);
    }
    row.cells[Math.floor(local.minute / MINUTES_PER_SLOT)] = { index, slot, label: local.toFormat('HH:mm') };
  });
  return rows;
}

type SlotState = 'past' | 'taken' | 'free';

const STATE_TEXT: Record<SlotState, string> = { past: 'in the past', taken: 'booked', free: 'free' };

export function SlotGrid({ slots, timezone, now, range, anchor, maxSlots, onPick, onExtend }: Props) {
  const rows = useMemo(() => buildRows(slots, timezone), [slots, timezone]);
  const position = useMemo(() => {
    const map = new Map<number, { row: number; column: number }>();
    rows.forEach((row, r) => row.cells.forEach((cell, c) => cell && map.set(cell.index, { row: r, column: c })));
    return map;
  }, [rows]);
  const firstFree = slots.findIndex((slot) => slot.available);
  const [focused, setFocused] = useState(() => (firstFree >= 0 ? firstFree : 0));
  const buttons = useRef(new Map<number, HTMLButtonElement>());
  const multiDay = new Set(rows.map((row) => row.day)).size > 1;

  const stateOf = (slot: Slot): SlotState => {
    if (new Date(slot.startAt).getTime() <= now) return 'past';
    return slot.available ? 'free' : 'taken';
  };

  const focusIndex = (index: number) => {
    const target = Math.max(0, Math.min(slots.length - 1, index));
    setFocused(target);
    buttons.current.get(target)?.focus();
    return target;
  };

  const cellAt = (row: number, column: number) => rows[row]?.cells[column] ?? null;

  const verticalTarget = (index: number, step: number) => {
    const at = position.get(index);
    if (!at) return index;
    for (let r = at.row + step; r >= 0 && r < rows.length; r += step) {
      const cell = cellAt(r, at.column);
      if (cell) return cell.index;
    }
    return index;
  };

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const at = position.get(index);
    let target: number | null = null;
    switch (event.key) {
      case 'ArrowLeft':
        target = index - 1;
        break;
      case 'ArrowRight':
        target = index + 1;
        break;
      case 'ArrowUp':
        target = verticalTarget(index, -1);
        break;
      case 'ArrowDown':
        target = verticalTarget(index, 1);
        break;
      case 'Home':
        target = event.ctrlKey || !at ? 0 : (rows[at.row]?.cells.find((cell) => cell)?.index ?? index);
        break;
      case 'End':
        target =
          event.ctrlKey || !at ? slots.length - 1 : ([...(rows[at.row]?.cells ?? [])].reverse().find((cell) => cell)?.index ?? index);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        if (slots[index]?.available) onPick(index);
        return;
      default:
        return;
    }
    event.preventDefault();
    const moved = focusIndex(target);
    if (event.shiftKey && moved !== index) onExtend(index, moved);
  };

  const reachable = (index: number) => anchor === null || checkRange(slots, anchor, index, maxSlots) === null;

  return (
    <div className="slot-grid" role="grid" aria-label="Time slots" aria-multiselectable="true" aria-describedby="slot-grid-help">
      <p id="slot-grid-help" className="visually-hidden">
        Use arrow keys to move, Enter to choose the start and the end, Shift with arrows to extend the selection.
      </p>
      {rows.map((row, r) => (
        <div key={row.key} role="rowgroup">
          {multiDay && row.day !== rows[r - 1]?.day && (
            <div role="row" className="slot-day-divider">
              <span role="columnheader">{row.day}</span>
            </div>
          )}
          <div role="row" className="slot-row">
            <span role="rowheader" className="slot-row-hour">
              {row.hour}
            </span>
            {row.cells.map((cell, column) => {
              if (!cell) return <span key={column} role="gridcell" aria-hidden="true" />;
              const state = stateOf(cell.slot);
              const inRange = range !== null && cell.index >= range.from && cell.index <= range.to;
              const endpoint = range !== null && (cell.index === range.from || cell.index === range.to);
              const disabled = state !== 'free';
              return (
                <div key={column} role="gridcell" aria-selected={inRange}>
                  <button
                    ref={(node) => {
                      if (node) buttons.current.set(cell.index, node);
                      else buttons.current.delete(cell.index);
                    }}
                    type="button"
                    tabIndex={cell.index === focused ? 0 : -1}
                    aria-disabled={disabled}
                    aria-label={`${cell.label}, ${STATE_TEXT[state]}${inRange ? ', selected' : ''}`}
                    className={cx(
                      'slot',
                      state === 'past' && 'slot-past',
                      state === 'taken' && 'slot-taken',
                      !disabled && !inRange && !reachable(cell.index) && 'slot-out-of-reach',
                      inRange && (endpoint ? 'slot-selected' : 'slot-in-range'),
                    )}
                    onFocus={() => setFocused(cell.index)}
                    onClick={(event) => {
                      if (disabled) return;
                      if (event.shiftKey && range) onExtend(range.from, cell.index);
                      else onPick(cell.index);
                    }}
                    onKeyDown={(event) => onKeyDown(event, cell.index)}
                  >
                    {cell.label}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SlotLegend() {
  return (
    <div className="legend" aria-hidden="true">
      <span>
        <i className="slot-legend-free" /> Free
      </span>
      <span>
        <i className="slot-legend-selected" /> Selected
      </span>
      <span>
        <i className="slot-legend-taken" /> Booked
      </span>
      <span>
        <i className="slot-legend-past" /> Past
      </span>
    </div>
  );
}
