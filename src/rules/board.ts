/**
 * The board interface. Both board shapes implement it, and everything else in the engine
 * (movement, and later lanes, barriers and modes) is written against it alone.
 */

export type CellId = string;

export type PieceType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';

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
  /** Whether this is a cell of the Hill, the central cells that certain Modes score. */
  hill: boolean;
  /** Which Region the cell is in, as an index into the board's Regions, or null for none. */
  region: number | null;
  /** Where the cell's centre is drawn, in cell widths, with seat 0's Home Side at the bottom. */
  x: number;
  y: number;
}

/**
 * The path a pawn follows, and where the pawn is on it: whose pawn it is, whose Home Side it is
 * travelling to, whether it has made its turn toward that side yet, and, on a Lane of
 * alternating steps, which side its next step goes to. Lanes cross, so a cell alone does not
 * say which way a pawn on it is going.
 */
export interface Lane {
  owner: Seat;
  target: Seat;
  turned?: boolean;
  /** On the hexagon board's Lane to the opposite side: 0 if the next step is to the left, 1 to the right. */
  zig?: 0 | 1;
}

/** One of the equal areas the board is divided into, which the Territories Mode scores. */
export interface Region {
  cells: CellId[];
  /** The seat whose Home Side it holds, who owns it as the game starts; null for none. */
  home: Seat | null;
}

/** The Regions of a board whose cells each say which one they are in. */
export function gatherRegions(cells: Cell[], homes: (Seat | null)[]): Region[] {
  const regions: Region[] = homes.map((home) => ({ cells: [], home }));
  for (const cell of cells) if (cell.region !== null) regions[cell.region]?.cells.push(cell.id);
  return regions;
}

export interface Board {
  /** How many Players this board seats. */
  readonly players: number;
  readonly cells: readonly Cell[];
  readonly regions: readonly Region[];
  /** How many headings a rook has, and a bishop: four on squares, six on hexagons. */
  readonly rookHeadings: number;
  readonly bishopHeadings: number;
  /** What each piece costs in the Draft on this board. */
  readonly costs: Readonly<Record<PieceType, number>>;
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
  /** The Lanes a pawn of this seat may be steered onto, each as it stands before the first move. */
  lanes(owner: Seat): Lane[];
  /** The Lane as it stands once its pawn has moved from one cell to another, by a step or a capture. */
  advance(from: CellId, to: CellId, lane: Lane): Lane;
  /** The next cell along a pawn's Lane, or null where the Lane ends. */
  pawnStep(from: CellId, lane: Lane): CellId | null;
  /** The cells a pawn on this cell of its Lane captures on. */
  pawnCaptures(from: CellId, lane: Lane): CellId[];
  /**
   * The pawn's Facing on this cell, in degrees clockwise from seat 0's straight ahead.
   * A pawn that has not turned faces `seatAngle(owner)`.
   */
  pawnFacing(at: CellId, lane: Lane): number;
  /** How many rows a cell is from a seat's Back Row, counted across the board: none on the row itself. */
  rowsFrom(at: CellId, seat: Seat): number;
}
