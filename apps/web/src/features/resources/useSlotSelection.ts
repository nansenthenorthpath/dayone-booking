import type { Slot } from '@task-manager/api-types';
import { useCallback, useEffect, useState } from 'react';

export interface SlotRange {
  from: number;
  to: number;
}

export type RangeProblem = 'blocked' | 'too-long' | 'taken';

interface Selection {
  range: SlotRange | null;
  fixed: number | null;
  pending: boolean;
}

const EMPTY: Selection = { range: null, fixed: null, pending: false };

export function checkRange(slots: readonly Slot[], a: number, b: number, maxSlots: number): RangeProblem | null {
  const from = Math.min(a, b);
  const to = Math.max(a, b);
  if (to - from + 1 > maxSlots) return 'too-long';
  if (slots.slice(from, to + 1).some((slot) => !slot.available)) return 'blocked';
  return null;
}

interface Options {
  maxSlots: number;
  paused: boolean;
  onProblem: (problem: RangeProblem) => void;
}

export function useSlotSelection(slots: readonly Slot[] | undefined, { maxSlots, paused, onProblem }: Options) {
  const [selection, setSelection] = useState<Selection>(EMPTY);

  const clear = useCallback(() => setSelection(EMPTY), []);

  const pick = useCallback(
    (index: number) => {
      if (!slots) return;
      setSelection((current) => {
        if (!current.pending || current.fixed === null) return { range: { from: index, to: index }, fixed: index, pending: true };
        const problem = checkRange(slots, current.fixed, index, maxSlots);
        if (problem) {
          onProblem(problem);
          return EMPTY;
        }
        return {
          range: { from: Math.min(current.fixed, index), to: Math.max(current.fixed, index) },
          fixed: current.fixed,
          pending: false,
        };
      });
    },
    [slots, maxSlots, onProblem],
  );

  const select = useCallback(
    (a: number, b: number) => {
      if (!slots) return;
      const problem = checkRange(slots, a, b, maxSlots);
      if (problem) {
        onProblem(problem);
        return;
      }
      setSelection({ range: { from: Math.min(a, b), to: Math.max(a, b) }, fixed: a, pending: false });
    },
    [slots, maxSlots, onProblem],
  );

  const extend = useCallback(
    (from: number, to: number) => {
      if (!slots) return;
      setSelection((current) => {
        const fixed = current.fixed ?? from;
        const problem = checkRange(slots, fixed, to, maxSlots);
        if (problem) {
          onProblem(problem);
          return current;
        }
        return { range: { from: Math.min(fixed, to), to: Math.max(fixed, to) }, fixed, pending: false };
      });
    },
    [slots, maxSlots, onProblem],
  );

  useEffect(() => {
    if (!slots || !selection.range || paused) return;
    if (slots.slice(selection.range.from, selection.range.to + 1).some((slot) => !slot.available)) {
      setSelection(EMPTY);
      onProblem('taken');
    }
  }, [slots, selection.range, paused, onProblem]);

  return { range: selection.range, anchor: selection.pending ? selection.fixed : null, pick, extend, select, clear };
}
