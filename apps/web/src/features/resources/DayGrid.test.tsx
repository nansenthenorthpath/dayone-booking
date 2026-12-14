import type { Slot } from '@task-manager/api-types';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DayGrid } from './DayGrid';
import { type RangeProblem, useSlotSelection } from './useSlotSelection';

const MAX_SLOTS = 16;
const NOW = new Date('2030-01-10T00:00:00Z').getTime();

function slotsFrom(count: number, taken: number[] = []): Slot[] {
  return Array.from({ length: count }, (_, index) => {
    const start = new Date(Date.UTC(2030, 0, 10, 9, index * 15));
    return {
      startAt: start.toISOString(),
      endAt: new Date(start.getTime() + 15 * 60_000).toISOString(),
      available: !taken.includes(index),
    };
  });
}

function Harness({
  slots,
  onProblem,
  onOpen = vi.fn(),
}: {
  slots: Slot[];
  onProblem: (problem: RangeProblem) => void;
  onOpen?: () => void;
}) {
  const { range, anchor, pick, extend, select, clear } = useSlotSelection(slots, { maxSlots: MAX_SLOTS, paused: false, onProblem });
  return (
    <DayGrid
      slots={slots}
      timezone="UTC"
      now={NOW}
      range={range}
      anchor={anchor}
      maxSlots={MAX_SLOTS}
      own={[]}
      onPick={pick}
      onBlocked={() => undefined}
      onExtend={extend}
      onSelect={select}
      onOpen={onOpen}
      onClear={clear}
    />
  );
}

const selected = () =>
  screen
    .getAllByRole('gridcell')
    .filter((cell) => cell.getAttribute('aria-selected') === 'true')
    .map((cell) => within(cell).getByRole('button').getAttribute('aria-label')?.slice(0, 5));

describe('DayGrid', () => {
  it('moves focus with the arrow keys, one quarter hour per row', async () => {
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(8)} onProblem={vi.fn()} />);
    await user.tab();
    expect(screen.getByRole('button', { name: /^09:00/ })).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(screen.getByRole('button', { name: /^09:30/ })).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: /^09:15/ })).toHaveFocus();
  });

  it('picks a start and an end with Enter and opens the sheet on the next Enter', async () => {
    const onOpen = vi.fn();
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(8)} onProblem={vi.fn()} onOpen={onOpen} />);
    await user.tab();
    await user.keyboard('{Enter}{ArrowDown}{ArrowDown}{Enter}');
    expect(selected()).toEqual(['09:00', '09:15', '09:30']);
    await user.keyboard('{Enter}');
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('extends with Shift+arrows, stops at a booked slot and clears with Escape', async () => {
    const onProblem = vi.fn();
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(8, [3])} onProblem={onProblem} />);
    await user.tab();
    await user.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
    expect(selected()).toEqual(['09:00', '09:15', '09:30']);
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(onProblem).toHaveBeenCalledWith('blocked');
    expect(selected()).toEqual(['09:00', '09:15', '09:30']);
    await user.keyboard('{Escape}');
    expect(selected()).toEqual([]);
  });

  it('refuses a range longer than four hours', async () => {
    const onProblem = vi.fn();
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(20)} onProblem={onProblem} />);
    await user.click(screen.getByRole('button', { name: /^09:00/ }));
    await user.click(screen.getByRole('button', { name: /^13:15/ }));
    expect(onProblem).toHaveBeenCalledWith('too-long');
    expect(selected()).toEqual([]);
  });
});
