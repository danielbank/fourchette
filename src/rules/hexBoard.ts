/** Hexagon cells on a six-sided board, seven cells to a side: the board for three, five and six Players. */
import type { Board, Cell, CellId, Seat } from './board.ts';

/** Cells along each side of the board. */
const SIDE = 7;
const RADIUS = SIDE - 1;

type Axial = readonly [q: number, r: number];

/**
 * Cells are named by axial coordinates `q,r`. A cell is drawn at x = q + r/2, y = r·√3/2, so
 * r grows toward seat 0 at the bottom and each row of constant r runs parallel to its side.
 */
export const hexId = (q: number, r: number): CellId => `${q},${r}`;

/** A rook leaves through a cell edge: the six touching cells, clockwise from up-left. */
const ROOK: Axial[] = [
  [0, -1],
  [1, -1],
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
];
/** A bishop leaves through a cell corner, between two rook headings: clockwise from straight up. */
const BISHOP: Axial[] = ROOK.map(([q, r], i) => {
  const [q2, r2] = ROOK[(i + 1) % 6]!;
  return [q + q2, r + r2];
});
/** A knight goes two rook steps straight, then one to either side. */
const KNIGHT: Axial[] = ROOK.flatMap(([q, r], i) =>
  [1, 5].map((side): Axial => {
    const [q2, r2] = ROOK[(i + side) % 6]!;
    return [2 * q + q2, 2 * r + r2];
  }),
);

const exists = (q: number, r: number) =>
  Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= RADIUS;

/** A cell turned one side clockwise round the centre. */
const turnOnce = ([q, r]: Axial): Axial => [-r, q + r];
const turned = (at: Axial, sides: number): Axial => {
  for (let i = 0; i < sides; i++) at = turnOnce(at);
  return at;
};

/** A Home Side for the seat at the bottom, as [q, r, backRow]: two rows of its edge. */
function homeAtBottom(corners: boolean): [number, number, boolean][] {
  const cells: [number, number, boolean][] = [];
  // The full Back Row is q = −6…0 and the row in front q = −6…1. Where neighbours share the
  // corners, the two cells at each end of both rows are left neutral.
  const trim = corners ? 0 : 1;
  for (let q = -RADIUS + trim; q <= -trim; q++) cells.push([q, RADIUS, true]);
  for (let q = -RADIUS + 2 * trim; q <= 1 - 2 * trim; q++) cells.push([q, RADIUS - 1, false]);
  return cells;
}

/**
 * @param sides which of the six sides, counted clockwise from the bottom, each seat has
 * @param corners whether a home keeps its corner cells, which it can when no neighbour shares them
 */
function hexBoard(sides: number[], corners: boolean): Board {
  const home = new Map<CellId, { seat: Seat; backRow: boolean }>();
  const homes = sides.map((side, seat) =>
    homeAtBottom(corners).map(([q, r, backRow]) => {
      const id = hexId(...turned([q, r], side));
      home.set(id, { seat, backRow });
      return id;
    }),
  );

  const cells: Cell[] = [];
  const at = new Map<CellId, { cell: Cell; q: number; r: number }>();
  for (let r = -RADIUS; r <= RADIUS; r++) {
    for (let q = -RADIUS; q <= RADIUS; q++) {
      if (!exists(q, r)) continue;
      const id = hexId(q, r);
      const cell: Cell = {
        id,
        shade: ((((q - r) % 3) + 3) % 3) as 0 | 1 | 2,
        home: home.get(id)?.seat ?? null,
        backRow: home.get(id)?.backRow ?? false,
        x: q + r / 2,
        y: (r * Math.sqrt(3)) / 2,
      };
      cells.push(cell);
      at.set(id, { cell, q, r });
    }
  }

  const offset = (from: CellId, d: Axial | undefined): CellId | null => {
    const here = at.get(from);
    if (!here || !d) return null;
    const [q, r] = [here.q + d[0], here.r + d[1]];
    return exists(q, r) ? hexId(q, r) : null;
  };

  return {
    players: sides.length,
    cells,
    rookHeadings: 6,
    bishopHeadings: 6,
    cellCorners: Array.from({ length: 6 }, (_, i) => {
      const a = ((-90 + 60 * i) * Math.PI) / 180;
      return [Math.cos(a) / Math.sqrt(3), Math.sin(a) / Math.sqrt(3)] as const;
    }),
    cell: (id) => at.get(id)?.cell,
    homeCells: (seat) => [...(homes[seat] ?? [])],
    seatAngle: (seat) => (sides[seat] ?? 0) * 60,
    rookStep: (from, heading) => offset(from, ROOK[heading]),
    bishopStep: (from, heading) => offset(from, BISHOP[heading]),
    knightCells: (from) => KNIGHT.map((d) => offset(from, d)).filter((id) => id !== null),
    // Hexagon pawns and their Lanes come with the hexagon games; until then a pawn has no move.
    lanes: () => [],
    laneAt: (_cell, lane) => lane,
    pawnStep: () => null,
    pawnCaptures: () => [],
    pawnFacing: (_cell, lane) => (sides[lane.owner] ?? 0) * 60,
  };
}

/** Three Players sit on alternate sides and keep the full two rows. */
export const threePlayerBoard = (): Board => hexBoard([0, 2, 4], true);
/** Five Players leave one side empty; every home has the six-player shape all the same. */
export const fivePlayerBoard = (): Board => hexBoard([0, 1, 2, 3, 4], false);
export const sixPlayerBoard = (): Board => hexBoard([0, 1, 2, 3, 4, 5], false);
