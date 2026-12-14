import type { Slot } from '@task-manager/api-types';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SlotGrid } from './SlotGrid';
import { type RangeProblem, useSlotSelection } from './useSlotSelection';

const MAX_SLOTS = 16;
const NOW = new Date('2030-01-10T00:00:00Z').getTime();

function slotsFrom(hour: number, count: number, taken: number[] = []): Slot[] {
  return Array.from({ length: count }, (_, index) => {
    const start = new Date(Date.UTC(2030, 0, 10, hour, index * 15));
    return {
      startAt: start.toISOString(),
      endAt: new Date(start.getTime() + 15 * 60_000).toISOString(),
      available: !taken.includes(index),
    };
  });
}

function Harness({ slots, onProblem }: { slots: Slot[]; onProblem: (problem: RangeProblem) => void }) {
  const { range, anchor, pick, extend } = useSlotSelection(slots, { maxSlots: MAX_SLOTS, paused: false, onProblem });
  return (
    <SlotGrid slots={slots} timezone="UTC" now={NOW} range={range} anchor={anchor} maxSlots={MAX_SLOTS} onPick={pick} onExtend={extend} />
  );
}

const selectedLabels = () =>
  screen
    .getAllByRole('gridcell')
    .filter((cell) => cell.getAttribute('aria-selected') === 'true')
    .map((cell) => within(cell).getByRole('button').textContent);

describe('SlotGrid', () => {
  it('lays slots out in hourly rows and moves focus with the arrow, Home and End keys', async () => {
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(9, 8)} onProblem={vi.fn()} />);

    expect(screen.getAllByRole('row')).toHaveLength(2);
    await user.tab();
    expect(screen.getByRole('button', { name: /^09:00/ })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: /^10:00/ })).toHaveFocus();
    await user.keyboard('{End}');
    expect(screen.getByRole('button', { name: /^10:45/ })).toHaveFocus();
    await user.keyboard('{Home}{ArrowUp}{ArrowRight}');
    expect(screen.getByRole('button', { name: /^09:15/ })).toHaveFocus();
  });

  it('selects a range with Enter on the start and the end slot', async () => {
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(9, 8)} onProblem={vi.fn()} />);

    await user.tab();
    await user.keyboard('{Enter}{ArrowRight}{ArrowRight}{Enter}');
    expect(selectedLabels()).toEqual(['09:00', '09:15', '09:30']);
  });

  it('extends the selection with Shift and arrows and refuses to cross a booked slot', async () => {
    const onProblem = vi.fn();
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(9, 8, [3])} onProblem={onProblem} />);

    await user.tab();
    await user.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
    expect(selectedLabels()).toEqual(['09:00', '09:15', '09:30']);
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(onProblem).toHaveBeenCalledWith('blocked');
    expect(selectedLabels()).toEqual(['09:00', '09:15', '09:30']);
    expect(screen.getByRole('button', { name: /^09:45, booked/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('reports a range that runs into a booked slot and clears the choice', async () => {
    const onProblem = vi.fn();
    const user = userEvent.setup();
    render(<Harness slots={slotsFrom(9, 8, [3])} onProblem={onProblem} />);

    await user.click(screen.getByRole('button', { name: /^09:00/ }));
    expect(screen.getByRole('button', { name: /^10:00/ })).toHaveClass('slot-out-of-reach');
    await user.click(screen.getByRole('button', { name: /^10:00/ }));
    expect(onProblem).toHaveBeenCalledWith('blocked');
    expect(selectedLabels()).toEqual([]);
  });
});
