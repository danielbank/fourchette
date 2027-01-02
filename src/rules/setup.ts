import { MODES } from './modes.ts';
import { DEFAULT_SETTINGS, type GameState, type Settings } from './types.ts';

/** An empty table waiting in the lobby. The Mode's own defaults apply where the table set nothing. */
export function newGame(settings: Partial<Settings> = {}, seed = 1): GameState {
  return {
    phase: 'lobby',
    players: [],
    hostId: null,
    settings: {
      ...DEFAULT_SETTINGS,
      ...MODES[settings.mode ?? DEFAULT_SETTINGS.mode].defaults,
      ...settings,
    },
    game: null,
    rng: seed | 0,
  };
}
