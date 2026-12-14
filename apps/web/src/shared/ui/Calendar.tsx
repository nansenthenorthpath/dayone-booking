import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DateTime } from 'luxon';
import { useState } from 'react';
import { cn } from '../lib/cn';
import { Button } from './Button';

interface Props {
  value: string;
  min: string;
  max: string;
  today: string;
  onChange: (iso: string) => void;
}

const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

export function Calendar({ value, min, max, today, onChange }: Props) {
  const [month, setMonth] = useState(() => DateTime.fromISO(value).startOf('month'));
  const lead = month.weekday - 1;
  const days = Array.from({ length: lead + (month.daysInMonth ?? 30) }, (_, i) => (i < lead ? null : month.plus({ days: i - lead })));

  return (
    <div className="glass rounded-lg p-3">
      <div className="mb-2 flex items-center justify-between">
        <Button
          variant="icon"
          aria-label="Previous month"
          disabled={(month.toISODate() ?? '') <= `${min.slice(0, 8)}01`}
          onClick={() => setMonth(month.minus({ months: 1 }))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <span className="text-sm font-medium" aria-live="polite">
          {month.toFormat('LLLL yyyy')}
        </span>
        <Button
          variant="icon"
          aria-label="Next month"
          disabled={(month.plus({ months: 1 }).toISODate() ?? '') > max}
          onClick={() => setMonth(month.plus({ months: 1 }))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-xs">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1 text-(--fg-subtle)">
            {day}
          </span>
        ))}
        {days.map((day, i) => {
          if (!day) return <span key={i} />;
          const iso = day.toISODate() ?? '';
          const disabled = iso < min || iso > max;
          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              aria-pressed={iso === value}
              aria-label={day.toFormat('cccc d LLLL')}
              aria-current={iso === today ? 'date' : undefined}
              onClick={() => onChange(iso)}
              className={cn(
                'h-8 rounded-sm tabular-nums hover:bg-muted disabled:opacity-30 disabled:hover:bg-transparent pointer-coarse:h-11',
                iso === today && 'font-semibold text-accent',
                iso === value && 'bg-accent text-(--accent-contrast) hover:bg-accent',
              )}
            >
              {day.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}
