import { describe, expect, it } from 'vitest';
import { describeDevice, relativeTime } from './device';

describe('describeDevice', () => {
  it('recognises common browsers and systems', () => {
    expect(describeDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Chrome/120.0 Safari/537.36')).toEqual({
      browser: 'Chrome',
      os: 'macOS',
      mobile: false,
    });
    expect(
      describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile Safari/604.1'),
    ).toEqual({
      browser: 'Safari',
      os: 'iOS',
      mobile: true,
    });
  });

  it('falls back when the agent is missing', () => {
    expect(describeDevice(null).browser).toBe('Unknown browser');
  });
});

describe('relativeTime', () => {
  it('picks the largest fitting unit', () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    expect(relativeTime('2026-12-14T09:00:00Z', now, 'en')).toBe('3 hours ago');
    expect(relativeTime('2026-12-12T12:00:00Z', now, 'en')).toBe('2 days ago');
  });
});
