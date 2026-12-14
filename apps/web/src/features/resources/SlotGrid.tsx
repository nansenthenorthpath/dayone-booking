import type { Slot } from '@task-manager/api-types';
import { type KeyboardEvent, useRef } from 'react';
import { formatTime } from '../../shared/lib/time';

export interface SlotRange {
  from: number;
  to: number;
}

interface Props {
  slots: Slot[];
  timezone: string;
  range: SlotRange | null;
  onPick: (index: number) => void;
}

const ROW_STEP = 4;
const KEY_OFFSETS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ROW_STEP, ArrowDown: ROW_STEP };

export function SlotGrid({ slots, timezone, range, onPick }: Props) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const moveFocus = (event: KeyboardEvent, index: number) => {
    const offset = KEY_OFFSETS[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    buttons.current[index + offset]?.focus();
  };

  return (
    <div className="slot-grid" role="group" aria-label="Time slots">
      {slots.map((slot, index) => {
        const selected = range !== null && index >= range.from && index <= range.to;
        return (
          <button
            key={slot.startAt}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            className={`slot ${slot.available ? '' : 'slot-taken'} ${selected ? 'slot-selected' : ''}`}
            disabled={!slot.available}
            aria-pressed={selected}
            onClick={() => onPick(index)}
            onKeyDown={(event) => moveFocus(event, index)}
          >
            {formatTime(slot.startAt, timezone)}
          </button>
        );
      })}
    </div>
  );
}
