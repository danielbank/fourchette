import type { Board, CellId, Seat } from './board.ts';
import type { Piece } from './movement.ts';
import { boardOf, legalMoves, startBlocked } from './play.ts';
import type { GameState, GameView, PieceView, PlayerId, PlayerView } from './types.ts';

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
  const board = boardOf(state);
  const open = state.phase === 'ended';
  const pieces: Record<CellId, PieceView> = {};
  for (const [cell, piece] of Object.entries(game.pieces)) {
    pieces[cell] = pieceView(board, cell, piece, open || piece.owner === seat);
  }
  return {
    ...game,
    pieces,
    yourSeat: seat === -1 ? null : seat,
    moves: seat === game.turn ? legalMoves(state) : [],
  };
}

/**
 * A pawn's Facing is public; its Target is its owner's secret until the game ends. A pawn that
 * has turned gives its Target away by its Facing, which is how the rules mean it to be.
 */
function pieceView(board: Board, cell: CellId, piece: Piece, showTarget: boolean): PieceView {
  if (piece.type !== 'pawn') return piece;
  const straight = board.seatAngle(piece.owner);
  const facing =
    piece.target === undefined
      ? straight
      : board.pawnFacing(cell, laneOfPawn(piece.owner, piece.target, piece.turned));
  if (showTarget) return { ...piece, facing };
  return { type: 'pawn', owner: piece.owner, facing };
}

const laneOfPawn = (owner: Seat, target: Seat, turned?: boolean) => ({
  owner,
  target,
  turned: turned ?? false,
});
