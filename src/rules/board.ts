/**
 * The board interface. Both board shapes implement it, and everything else in the engine
 * (movement, and later lanes, barriers and modes) is written against it alone.
 */

export type CellId = string;

/** A Player's place at the board, counted clockwise from 0. */
export type Seat = number;

export interface Cell {
  id: CellId;
  /** Two shades on square boards, three on the hexagon board. A bishop never leaves its shade. */
  shade: 0 | 1 | 2;
  /** The seat whose Home Side this cell belongs to, if any. */
  home: Seat | null;
  /** Whether this is a cell of the Back Row of that Home Side. */
  backRow: boolean;
  /** Where the cell's centre is drawn, in cell widths, with seat 0's Home Side at the bottom. */
  x: number;
  y: number;
}

/**
 * The path a pawn follows: whose pawn it is, whose Home Side it is travelling to, and whether
 * it has made its turn toward that side yet. Lanes cross, so a cell alone does not say which
 * way a pawn on it is going.
 */
export interface Lane {
  owner: Seat;
  target: Seat;
  turned?: boolean;
}

export interface Board {
  /** How many Players this board seats. */
  readonly players: number;
  readonly cells: readonly Cell[];
  /** How many headings a rook has, and a bishop: four on squares, six on hexagons. */
  readonly rookHeadings: number;
  readonly bishopHeadings: number;
  /** The corners of every cell, as offsets from its centre, for drawing. */
  readonly cellCorners: readonly (readonly [number, number])[];
  cell(id: CellId): Cell | undefined;
  /** A Home Side's cells: the Back Row from its owner's left to right, then the row in front. */
  homeCells(seat: Seat): CellId[];
  /** How far clockwise round the board a seat's Home Side is from seat 0's, in degrees. */
  seatAngle(seat: Seat): number;
  /** The cell one rook step from a cell in a heading, or null at the edge of the board. */
  rookStep(from: CellId, heading: number): CellId | null;
  /** The cell one bishop step from a cell in a heading, or null at the edge of the board. */
  bishopStep(from: CellId, heading: number): CellId | null;
  /** The cells a knight on this cell can land on. */
  knightCells(from: CellId): CellId[];
  /** The Lanes a pawn of this seat may be steered onto. */
  lanes(owner: Seat): Lane[];
  /** The Lane as it stands for a pawn on this cell: turned, if the cell is at or past its turn. */
  laneAt(at: CellId, lane: Lane): Lane;
  /** The next cell along a pawn's Lane, or null where the Lane ends. */
  pawnStep(from: CellId, lane: Lane): CellId | null;
  /** The cells a pawn on this cell of its Lane captures on. */
  pawnCaptures(from: CellId, lane: Lane): CellId[];
  /**
   * The pawn's Facing on this cell, in degrees clockwise from seat 0's straight ahead.
   * A pawn that has not turned faces `seatAngle(owner)`.
   */
  pawnFacing(at: CellId, lane: Lane): number;
}
