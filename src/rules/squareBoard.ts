/** Square cells: the 8×8 board for two Players and the 14×14 board with its corners missing for four. */
import {
  gatherRegions,
  type Board,
  type Cell,
  type CellId,
  type Lane,
  type Seat,
} from './board.ts';
import { COSTS } from './costs.ts';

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
const NO_HOMES = [null, null, null, null];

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
  const quarters = (seat: Seat) => seat * (4 / sides);
  /** The same turn undone: a cell of the board as the given seat sees it from the bottom. */
  const local = (col: number, row: number, seat: Seat) => turned(col, row, (sides - seat) % sides);

  /** How a pawn stands on a cell, in its owner's own frame: where it is and which way it heads. */
  type Heading = 'up' | 'left' | 'right';
  const STEP: Record<Heading, [number, number]> = { up: [0, 1], left: [-1, 0], right: [1, 0] };
  const ANGLE: Record<Heading, number> = { up: 0, left: 270, right: 90 };
  const CAPTURES: Record<Heading, [number, number][]> = {
    up: [
      [-1, 1],
      [1, 1],
    ],
    left: [
      [-1, 1],
      [-1, -1],
    ],
    right: [
      [1, 1],
      [1, -1],
    ],
  };
  /**
   * To the Player opposite a pawn goes straight up its file. To a neighbour it goes up, then
   * makes one quarter-turn: on column c at row `width − 1 − c` for the left, row c for the right.
   */
  const heading = (col: number, row: number, lane: Lane): Heading => {
    const side = (((lane.target - lane.owner) % players) + players) % players;
    const toward: Heading = side === players / 2 ? 'up' : side < players / 2 ? 'left' : 'right';
    if (toward === 'up') return 'up';
    const turnRow = toward === 'left' ? width - 1 - col : col;
    return lane.turned || row >= turnRow ? toward : 'up';
  };
  const pawn = (from: CellId, lane: Lane) => {
    const here = at.get(from);
    if (!here) return null;
    const [col, row] = local(here.col, here.row, lane.owner);
    const facing = heading(col, row, lane);
    const cellAt = ([dc, dr]: [number, number]): CellId | null => {
      const [c, r] = turned(col + dc, row + dr, lane.owner);
      return exists(c, r) ? squareId(c, r) : null;
    };
    return { facing, cellAt };
  };

  /**
   * The Regions. A board without arms is its four quadrants, two to each home. With arms, each
   * arm is the Region of the seat whose home it holds, followed by the four quadrants of the
   * square between them.
   */
  const half = (width - 2 * corner) / 2;
  const quadrant = (col: number, row: number) =>
    (row - corner >= half ? 2 : 0) + (col - corner >= half ? 1 : 0);
  const arms = corner > 0 ? sides : 0;
  const regionOf = (col: number, row: number): number => {
    for (let seat = 0; seat < arms; seat++) if (local(col, row, seat)[1] < corner) return seat;
    return arms + quadrant(col, row);
  };
  const regionHomes: (Seat | null)[] =
    corner > 0
      ? [...Array.from({ length: arms }, (_, seat) => (seat < players ? seat : null)), ...NO_HOMES]
      : [0, 0, 1, 1];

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
        // The central 2×2.
        hill: [col, row].every((n) => n === width / 2 - 1 || n === width / 2),
        region: regionOf(col, row),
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
    regions: gatherRegions(cells, regionHomes),
    rookHeadings: 4,
    bishopHeadings: 4,
    costs: COSTS,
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
    lanes: (owner) =>
      Array.from({ length: players }, (_, target) => ({ owner, target })).filter(
        (lane) => lane.target !== owner,
      ),
    advance: (_from, to, lane) => {
      const facing = pawn(to, lane)?.facing ?? 'up';
      return facing === 'up' ? lane : { ...lane, turned: true };
    },
    pawnStep: (from, lane) => {
      const p = pawn(from, lane);
      return p ? p.cellAt(STEP[p.facing]) : null;
    },
    pawnCaptures: (from, lane) => {
      const p = pawn(from, lane);
      return p ? CAPTURES[p.facing].map(p.cellAt).filter((id) => id !== null) : [];
    },
    rowsFrom: (cell, seat) => {
      const here = at.get(cell);
      return here ? local(here.col, here.row, seat)[1] : Infinity;
    },
    pawnFacing: (cell, lane) =>
      (ANGLE[pawn(cell, lane)?.facing ?? 'up'] + quarters(lane.owner) * 90) % 360,
  };
}

export const twoPlayerBoard = (): Board => squareBoard(2, 8, 0, 2);
export const fourPlayerBoard = (): Board => squareBoard(4, 14, 3, 4);
