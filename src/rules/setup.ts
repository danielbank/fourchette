import type { GameState } from './types.ts';

/** An empty table waiting in the lobby. */
export function newGame(): GameState {
  return { phase: 'lobby', players: [], hostId: null };
}
