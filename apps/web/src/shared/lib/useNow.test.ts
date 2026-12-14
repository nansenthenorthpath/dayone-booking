import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNow } from './useNow';

describe('useNow', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2030-01-10T10:00:00Z') }));
  afterEach(() => vi.useRealTimers());

  it('re-renders with the current time on every tick', () => {
    const { result } = renderHook(() => useNow(1000));
    const first = result.current;
    act(() => vi.advanceTimersByTime(1000));
    expect(result.current - first).toBe(1000);
  });
});
