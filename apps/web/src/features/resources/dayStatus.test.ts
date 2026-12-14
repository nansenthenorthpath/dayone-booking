import type { Slot } from '@task-manager/api-types';
import { describe, expect, it } from 'vitest';
import { dayStatus } from './dayStatus';

const base = Date.parse('2026-12-14T10:00:00Z');
const slot = (offset: number, available: boolean): Slot => ({
  startAt: new Date(base + offset * 15 * 60_000).toISOString(),
  endAt: new Date(base + (offset + 1) * 15 * 60_000).toISOString(),
  available,
});

describe('dayStatus', () => {
  it('is loading without data', () => {
    expect(dayStatus(undefined, base, 'UTC').kind).toBe('loading');
  });

  it('reports free now with the end of the free run', () => {
    const status = dayStatus([slot(-1, false), slot(1, true), slot(2, true), slot(3, false)], base, 'UTC');
    expect(status).toEqual({ kind: 'now', until: '10:45', freeMinutes: 30 });
  });

  it('reports the next free time when the room is busy for now', () => {
    const status = dayStatus([slot(1, false), slot(2, false), slot(6, true)], base, 'UTC');
    expect(status).toEqual({ kind: 'later', from: '11:30', freeMinutes: 15 });
  });

  it('reports fully booked when nothing is left today', () => {
    expect(dayStatus([slot(1, false), slot(-3, true)], base, 'UTC').kind).toBe('full');
  });
});
