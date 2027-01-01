import { DEFAULT_SETTINGS, type GameState, type Settings } from './types.ts';

/** An empty table waiting in the lobby. */
export function newGame(settings: Partial<Settings> = {}, seed = 1): GameState {
  return {
    phase: 'lobby',
    players: [],
    hostId: null,
    settings: { ...DEFAULT_SETTINGS, ...settings },
    game: null,
    rng: seed | 0,
  };
}
