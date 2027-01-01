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

export interface Board {
  /** How many Players this board seats. */
  readonly players: number;
  readonly cells: readonly Cell[];
  /** How many headings a rook has, and a bishop: four on squares, six on hexagons. */
  readonly rookHeadings: number;
  readonly bishopHeadings: number;
  cell(id: CellId): Cell | undefined;
  /** The cell one rook step from a cell in a heading, or null at the edge of the board. */
  rookStep(from: CellId, heading: number): CellId | null;
  /** The cell one bishop step from a cell in a heading, or null at the edge of the board. */
  bishopStep(from: CellId, heading: number): CellId | null;
  /** The cells a knight on this cell can land on. */
  knightCells(from: CellId): CellId[];
}
