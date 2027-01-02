import type { Board, CellId } from './board.ts';
import { laneOf, type Piece } from './movement.ts';
import { inCheck } from './check.ts';
import { nextDeadline } from './clock.ts';
import { draftBlocked } from './draft.ts';
import { kingRows, MODES, onHill } from './modes.ts';
import { boardOf, legalMoves, startBlocked } from './play.ts';
import type { GameState, GameView, PieceView, PlayerId, PlayerView } from './types.ts';

/** The state as one device may see it. */
export function viewFor(state: GameState, viewer: PlayerId, now = 0): PlayerView {
  return {
    phase: state.phase,
    players: state.players,
    hostId: state.hostId,
    you: state.players.some((p) => p.id === viewer) ? viewer : null,
    settings: state.settings,
    startBlocked: state.phase === 'lobby' ? startBlocked(state) : null,
    draftBlocked: draftBlockedFor(state, viewer),
    now,
    deadline: nextDeadline(state),
    game: gameView(state, viewer),
  };
}

function draftBlockedFor(state: GameState, viewer: PlayerId): string | null {
  const seat = state.game?.seats.indexOf(viewer) ?? -1;
  if (state.phase !== 'draft' || seat === -1 || state.game?.draft.ready[seat]) return null;
  return draftBlocked(state, seat);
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
  // A Force is its Player's secret until the Draft ends and all are revealed together.
  const forces = game.draft.forces.map((f, s) =>
    state.phase === 'draft' && s !== seat ? null : f,
  );
  // So is an arrangement, until the Deployment ends.
  const hidden = state.phase === 'draft' || state.phase === 'deploy';
  const placed = game.deploy.placed.map((cells, s) => (hidden && s !== seat ? null : cells));
  return {
    ...game,
    draft: { ...game.draft, forces },
    deploy: { ...game.deploy, placed },
    pieces,
    yourSeat: seat === -1 ? null : seat,
    moves: seat === game.turn ? legalMoves(state) : [],
    onHill: MODES[state.settings.mode].hill ? onHill(game, board) : null,
    owners: MODES[state.settings.mode].regions ? game.owners : null,
    kingRows: MODES[state.settings.mode].flag ? kingRows(game, board) : null,
    inCheck: MODES[state.settings.mode].check
      ? game.seats.map((_, s) => !game.eliminated[s] && inCheck(board, game.pieces, s))
      : null,
  };
}

/**
 * A pawn's Facing is public; its Target is its owner's secret until the game ends. A pawn that
 * has turned gives its Target away by its Facing, which is how the rules mean it to be.
 */
function pieceView(board: Board, cell: CellId, piece: Piece, showTarget: boolean): PieceView {
  if (piece.type !== 'pawn') return piece;
  const lane = laneOf(piece);
  const facing = lane ? board.pawnFacing(cell, lane) : board.seatAngle(piece.owner);
  if (showTarget) return { ...piece, facing };
  return { type: 'pawn', owner: piece.owner, facing };
}
