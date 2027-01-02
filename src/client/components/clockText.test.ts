import { describe, expect, it } from 'vitest';
import { clockText, timeLeft } from './clockText.ts';

describe('Clock text', () => {
  it('shows minutes and seconds', () => {
    expect(clockText(5 * 60_000)).toBe('5:00');
    expect(clockText(61_000)).toBe('1:01');
    expect(clockText(9_000)).toBe('0:09');
  });

  it('keeps showing a second until it is used up, and never goes below nothing', () => {
    expect(clockText(59_001)).toBe('1:00');
    expect(clockText(1)).toBe('0:01');
    expect(clockText(0)).toBe('0:00');
    expect(clockText(-300)).toBe('0:00');
  });
});

describe('Time left on the server’s deadline', () => {
  it('counts from the server’s time, less how long the device has held the view', () => {
    // The device's own clock is never consulted: the server is five hours ahead of nothing.
    const view = { now: 18_000_000, deadline: 18_030_000 };
    expect(timeLeft(view, 0)).toBe(30_000);
    expect(timeLeft(view, 12_500)).toBe(17_500);
    expect(timeLeft(view, 31_000)).toBe(0);
  });

  it('is nothing when no Clock or Setup Timer is running', () => {
    expect(timeLeft({ now: 5, deadline: null }, 100)).toBeNull();
  });
});
