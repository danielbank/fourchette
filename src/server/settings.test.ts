import { describe, expect, it } from 'vitest';
import { settingsFromEnv } from './settings.ts';

describe('Settings from the environment', () => {
  it('leaves the defaults alone when nothing is set', () => {
    expect(settingsFromEnv({})).toEqual({});
  });

  it('takes a Mode and a Round limit', () => {
    expect(settingsFromEnv({ MODE: 'lastManOnTheHill', ROUNDS: '10' })).toEqual({
      mode: 'lastManOnTheHill',
      roundLimit: 10,
    });
  });

  it('takes no Round limit', () => {
    expect(settingsFromEnv({ ROUNDS: 'none' })).toEqual({ roundLimit: null });
  });

  it('takes a Clock and a Setup Timer', () => {
    expect(settingsFromEnv({ CLOCK: 'blitz', SETUP_TIMER: '2' })).toEqual({
      clock: { kind: 'bank', ms: 300_000 },
      setupTimer: 120_000,
    });
    expect(settingsFromEnv({ CLOCK: 'fixed30', SETUP_TIMER: 'off' })).toEqual({
      clock: { kind: 'fixed', ms: 30_000 },
      setupTimer: null,
    });
  });

  it('refuses a Clock that does not exist and a Setup Timer that is not a time', () => {
    expect(() => settingsFromEnv({ CLOCK: 'hourglass' })).toThrow(/bullet/);
    expect(() => settingsFromEnv({ SETUP_TIMER: 'soon' })).toThrow(/SETUP_TIMER/);
  });

  it('refuses a Mode that does not exist, naming the ones that do', () => {
    expect(() => settingsFromEnv({ MODE: 'toString' })).toThrow(/kingOfTheHill/);
  });

  it('refuses a Round limit that is not a whole number of at least one', () => {
    expect(() => settingsFromEnv({ ROUNDS: '0' })).toThrow(/ROUNDS/);
    expect(() => settingsFromEnv({ ROUNDS: 'ten' })).toThrow(/ROUNDS/);
  });
});
