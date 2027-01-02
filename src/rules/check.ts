/** Check: the rules about a Player's last king, which only some Modes play by. */
import type { Board, CellId, Seat } from './board.ts';
import { movesFrom, type Piece } from './movement.ts';

type Pieces = Record<CellId, Piece>;

/** The cell of a seat's only king: null with no king, and with two or more, none of which is the last. */
export function lastKing(pieces: Pieces, seat: Seat): CellId | null {
  const kings = Object.keys(pieces).filter(
    (cell) => pieces[cell]?.owner === seat && pieces[cell]?.type === 'king',
  );
  return kings.length === 1 ? kings[0]! : null;
}

/** Whether another Player's piece could capture what stands on a cell. A pawn's Facing decides what it attacks. */
export function attacked(board: Board, pieces: Pieces, cell: CellId): boolean {
  const owner = pieces[cell]?.owner;
  return Object.entries(pieces).some(
    ([from, piece]) =>
      piece.owner !== owner &&
      movesFrom(board, { pieces }, from).some((move) => move.capture && move.to === cell),
  );
}

/** Whether a seat's last king is attacked by anyone. A Player with a spare king is never in check. */
export function inCheck(board: Board, pieces: Pieces, seat: Seat): boolean {
  const king = lastKing(pieces, seat);
  return king !== null && attacked(board, pieces, king);
}
