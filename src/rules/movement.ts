/** How the pieces move. Written against the board interface only: no cell shape is assumed. */
import type { Board, CellId, Seat } from './board.ts';

export type PieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';

export interface Piece {
  type: PieceType;
  /** The seat of the Player it belongs to. */
  owner: Seat;
  /** Set once a pawn has made its first move, which is the only one that may be a double step. */
  moved?: true;
}

/** What stands where. */
export interface Position {
  pieces: Record<CellId, Piece>;
}

export interface Move {
  from: CellId;
  to: CellId;
  /** Whether the move takes an enemy piece standing on `to`. */
  capture: boolean;
}

type Step = (from: CellId, heading: number) => CellId | null;

/** Every move the piece on a cell could make, ignoring whose turn it is. */
export function movesFrom(board: Board, position: Position, from: CellId): Move[] {
  const piece = position.pieces[from];
  if (!piece || !board.cell(from)) return [];
  const moves: Move[] = [];

  /** Adds a landing cell; true if the cell was empty, so a slide may carry on past it. */
  const land = (to: CellId): boolean => {
    const there = position.pieces[to];
    if (!there) moves.push({ from, to, capture: false });
    else if (there.owner !== piece.owner) moves.push({ from, to, capture: true });
    return !there;
  };
  const slide = (step: Step, headings: number) => {
    for (let heading = 0; heading < headings; heading++) {
      for (let at = step(from, heading); at !== null && land(at); at = step(at, heading));
    }
  };
  const stepOnce = (step: Step, headings: number) => {
    for (let heading = 0; heading < headings; heading++) {
      const to = step(from, heading);
      if (to !== null) land(to);
    }
  };

  switch (piece.type) {
    case 'rook':
      slide(board.rookStep, board.rookHeadings);
      break;
    case 'bishop':
      slide(board.bishopStep, board.bishopHeadings);
      break;
    case 'queen':
      slide(board.rookStep, board.rookHeadings);
      slide(board.bishopStep, board.bishopHeadings);
      break;
    case 'king':
      stepOnce(board.rookStep, board.rookHeadings);
      stepOnce(board.bishopStep, board.bishopHeadings);
      break;
    case 'knight':
      for (const to of board.knightCells(from)) land(to);
      break;
    case 'pawn':
      for (const lane of board.lanes(piece.owner)) {
        const one = board.pawnStep(from, lane);
        if (one !== null && !position.pieces[one]) {
          moves.push({ from, to: one, capture: false });
          const two = piece.moved ? null : board.pawnStep(one, lane);
          if (two !== null && !position.pieces[two]) moves.push({ from, to: two, capture: false });
        }
        for (const to of board.pawnCaptures(from, lane)) {
          const there = position.pieces[to];
          if (there && there.owner !== piece.owner) moves.push({ from, to, capture: true });
        }
      }
      break;
  }
  return moves;
}
