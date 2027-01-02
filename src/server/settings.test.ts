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

  it('refuses a Mode that does not exist, naming the ones that do', () => {
    expect(() => settingsFromEnv({ MODE: 'toString' })).toThrow(/kingOfTheHill/);
  });

  it('refuses a Round limit that is not a whole number of at least one', () => {
    expect(() => settingsFromEnv({ ROUNDS: '0' })).toThrow(/ROUNDS/);
    expect(() => settingsFromEnv({ ROUNDS: 'ten' })).toThrow(/ROUNDS/);
  });
});
