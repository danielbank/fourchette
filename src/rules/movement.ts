/** How the pieces move. Written against the board interface only: no cell shape is assumed. */
import type { Board, CellId, Lane, PieceType, Seat } from './board.ts';

export type { PieceType };

export interface Piece {
  type: PieceType;
  /** The seat of the Player it belongs to. */
  owner: Seat;
  /**
   * A pawn's Target: the seat whose Home Side it is travelling to. Chosen by its owner on the
   * pawn's first move, never changed, and hidden from the other Players until the game ends.
   */
  target?: Seat;
  /** Set once a pawn has made the turn on its Lane toward its Target. */
  turned?: true;
  /** On a Lane of alternating steps: the side the pawn's next step goes to. */
  zig?: 0 | 1;
}

/** What a pawn may promote to on its Target's Back Row, and a king too where the table allows it. */
export const PROMOTIONS: PieceType[] = ['queen', 'rook', 'bishop', 'knight'];

/** What stands where. */
export interface Position {
  pieces: Record<CellId, Piece>;
}

export interface Move {
  from: CellId;
  to: CellId;
  /** Whether the move takes an enemy piece standing on `to`. */
  capture: boolean;
  /** On a pawn's first move: the Target this move commits it to. */
  target?: Seat;
  /** On a first move onto a Lane of alternating steps: which side the first step goes to. */
  zig?: 0 | 1;
  /** On a pawn's move onto its Target's Back Row: the piece it becomes. */
  promote?: PieceType;
}

/** The Lane a steered pawn is on, or undefined for a pawn that has not made its first move. */
export function laneOf(piece: Piece): Lane | undefined {
  if (piece.type !== 'pawn' || piece.target === undefined) return undefined;
  const lane: Lane = { owner: piece.owner, target: piece.target, turned: piece.turned ?? false };
  if (piece.zig !== undefined) lane.zig = piece.zig;
  return lane;
}

/** A pawn standing on its Lane as the Lane now stands. */
export function pawnOn(lane: Lane): Piece {
  const pawn: Piece = { type: 'pawn', owner: lane.owner, target: lane.target };
  if (lane.turned) pawn.turned = true;
  if (lane.zig !== undefined) pawn.zig = lane.zig;
  return pawn;
}

/** The cells of a Lane from a cell to where it ends, were nothing in the way. */
export function lanePath(board: Board, from: CellId, lane: Lane): CellId[] {
  const path = [from];
  let at = from;
  let heading = lane;
  // A Lane never revisits a cell, so the board's size bounds the walk.
  for (let i = 0; i < board.cells.length; i++) {
    const next = board.pawnStep(at, heading);
    if (next === null) break;
    path.push(next);
    heading = board.advance(at, next, heading);
    at = next;
  }
  return path;
}

type Step = (from: CellId, heading: number) => CellId | null;

/** Every move the piece on a cell could make, ignoring whose turn it is. */
export function movesFrom(
  board: Board,
  position: Position,
  from: CellId,
  promotions: PieceType[] = PROMOTIONS,
): Move[] {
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
    case 'pawn': {
      // An unsteered pawn may take any Lane; its first move says which.
      const steered = laneOf(piece);
      for (const lane of steered ? [steered] : board.lanes(piece.owner)) {
        const arrive = (to: CellId, capture: boolean) => {
          const there = board.cell(to);
          const promotes = there?.home === lane.target && there.backRow;
          for (const promote of promotes ? promotions : [undefined]) {
            moves.push({
              from,
              to,
              capture,
              ...(steered ? {} : { target: lane.target }),
              ...(steered || lane.zig === undefined ? {} : { zig: lane.zig }),
              ...(promote ? { promote } : {}),
            });
          }
        };
        const one = board.pawnStep(from, lane);
        if (one !== null && !position.pieces[one]) {
          arrive(one, false);
          // The double step: only as the first move, along the Lane.
          const two = steered ? null : board.pawnStep(one, board.advance(from, one, lane));
          if (two !== null && !position.pieces[two]) arrive(two, false);
        }
        for (const to of board.pawnCaptures(from, lane)) {
          const there = position.pieces[to];
          if (there && there.owner !== piece.owner) arrive(to, true);
        }
      }
      break;
    }
  }
  return moves;
}
