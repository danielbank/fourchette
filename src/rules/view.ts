import type { GameState, PlayerId, PlayerView } from './types.ts';

/** The state as one device may see it. */
export function viewFor(state: GameState, viewer: PlayerId): PlayerView {
  return {
    phase: state.phase,
    players: state.players,
    hostId: state.hostId,
    you: state.players.some((p) => p.id === viewer) ? viewer : null,
  };
}
