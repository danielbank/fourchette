import { legalMoves, startBlocked } from './play.ts';
import type { GameState, GameView, PlayerId, PlayerView } from './types.ts';

/** The state as one device may see it. */
export function viewFor(state: GameState, viewer: PlayerId): PlayerView {
  return {
    phase: state.phase,
    players: state.players,
    hostId: state.hostId,
    you: state.players.some((p) => p.id === viewer) ? viewer : null,
    settings: state.settings,
    startBlocked: state.phase === 'lobby' ? startBlocked(state) : null,
    game: gameView(state, viewer),
  };
}

function gameView(state: GameState, viewer: PlayerId): GameView | null {
  const { game } = state;
  if (!game) return null;
  const seat = game.seats.indexOf(viewer);
  return {
    ...game,
    yourSeat: seat === -1 ? null : seat,
    moves: seat === game.turn ? legalMoves(state) : [],
  };
}
