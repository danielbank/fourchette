/** Square cells: the 8×8 board for two Players and the 14×14 board with its corners missing for four. */
import type { Board, Cell, CellId, Lane, Seat } from './board.ts';

/** Seat 0's forward, then each next seat's, clockwise. Seat 0 sits at the bottom, at row 0. */
const ROOK = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
] as const;
/** Each bishop heading lies between the rook heading of the same number and the next. */
const BISHOP = [
  [1, 1],
  [1, -1],
  [-1, -1],
  [-1, 1],
] as const;
const KNIGHT = [
  [1, 2],
  [2, 1],
  [2, -1],
  [1, -2],
  [-1, -2],
  [-2, -1],
  [-2, 1],
  [-1, 2],
] as const;

const HOME_WIDTH = 8;
const HOME_DEPTH = 2;

export const squareId = (col: number, row: number): CellId => `${col},${row}`;

/**
 * A square board of `width` cells a side, with a square of `corner` cells missing at each
 * corner, and a Home Side every `360 / sides` degrees.
 */
function squareBoard(players: number, width: number, corner: number, sides: 2 | 4): Board {
  const exists = (col: number, row: number) => {
    const inside = (v: number) => v >= 0 && v < width;
    const edge = (v: number) => v < corner || v >= width - corner;
    return inside(col) && inside(row) && !(edge(col) && edge(row));
  };
  /** A cell of seat 0's side, turned clockwise to the given seat's side. */
  const turned = (col: number, row: number, seat: Seat): [number, number] => {
    let at: [number, number] = [col, row];
    const quarters = seat * (4 / sides);
    for (let i = 0; i < quarters; i++) at = [at[1], width - 1 - at[0]];
    return at;
  };

  const home = new Map<CellId, { seat: Seat; backRow: boolean }>();
  const homes: CellId[][] = [];
  for (let seat = 0; seat < players; seat++) {
    const mine: CellId[] = [];
    for (let depth = 0; depth < HOME_DEPTH; depth++) {
      for (let i = 0; i < HOME_WIDTH; i++) {
        const [col, row] = turned((width - HOME_WIDTH) / 2 + i, depth, seat);
        home.set(squareId(col, row), { seat, backRow: depth === 0 });
        mine.push(squareId(col, row));
      }
    }
    homes.push(mine);
  }
  /** The rook heading that is straight ahead for a seat. */
  const forward = (seat: Seat) => seat * (4 / sides);

  const cells: Cell[] = [];
  const at = new Map<CellId, { cell: Cell; col: number; row: number }>();
  for (let row = 0; row < width; row++) {
    for (let col = 0; col < width; col++) {
      if (!exists(col, row)) continue;
      const id = squareId(col, row);
      const cell: Cell = {
        id,
        shade: ((col + row) % 2) as 0 | 1,
        home: home.get(id)?.seat ?? null,
        backRow: home.get(id)?.backRow ?? false,
        x: col - (width - 1) / 2,
        y: (width - 1) / 2 - row,
      };
      cells.push(cell);
      at.set(id, { cell, col, row });
    }
  }

  const offset = (from: CellId, d: readonly [number, number] | undefined): CellId | null => {
    const here = at.get(from);
    if (!here || !d) return null;
    const [col, row] = [here.col + d[0], here.row + d[1]];
    return exists(col, row) ? squareId(col, row) : null;
  };

  return {
    players,
    cells,
    rookHeadings: 4,
    bishopHeadings: 4,
    cellCorners: [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ],
    cell: (id) => at.get(id)?.cell,
    homeCells: (seat) => [...(homes[seat] ?? [])],
    seatAngle: (seat) => seat * (360 / sides),
    rookStep: (from, heading) => offset(from, ROOK[heading]),
    bishopStep: (from, heading) => offset(from, BISHOP[heading]),
    knightCells: (from) => KNIGHT.map((d) => offset(from, d)).filter((id) => id !== null),
    // Until pawns are steered, the one Lane runs straight up the file to the Player opposite.
    lanes: (owner) => [{ owner, target: (owner + players / 2) % players }],
    pawnStep: (from, lane) => offset(from, ROOK[forward(lane.owner)]),
    pawnCaptures: (from, lane: Lane) =>
      [BISHOP[(forward(lane.owner) + 3) % 4], BISHOP[forward(lane.owner)]]
        .map((d) => offset(from, d))
        .filter((id) => id !== null),
  };
}

export const twoPlayerBoard = (): Board => squareBoard(2, 8, 0, 2);
export const fourPlayerBoard = (): Board => squareBoard(4, 14, 3, 4);
