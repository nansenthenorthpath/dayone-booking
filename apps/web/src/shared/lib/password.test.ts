import { describe, expect, it } from 'vitest';
import { passwordChecks, passwordStrength } from './password';

describe('passwordStrength', () => {
  it('is 0 below the required length', () => {
    expect(passwordStrength('Ab1!')).toBe(0);
  });

  it('caps common and guessable passwords at weak', () => {
    expect(passwordStrength('Password123!')).toBe(1);
    expect(passwordStrength('ann.smith-2026!', 'ann.smith@example.com')).toBe(1);
  });

  it('grows with variety and length', () => {
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('abcdEFGH1')).toBe(2);
    expect(passwordStrength('abcdEFGH1!')).toBe(3);
    expect(passwordStrength('violet-Harbor-4-lamps')).toBe(4);
  });
});

describe('passwordChecks', () => {
  it('marks only the length rule as required', () => {
    expect(
      passwordChecks('x')
        .filter((c) => c.required)
        .map((c) => c.id),
    ).toEqual(['length']);
  });
});
