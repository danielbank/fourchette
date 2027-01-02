/** Hexagon cells on a six-sided board, seven cells to a side: the board for three, five and six Players. */
import {
  gatherRegions,
  type Board,
  type Cell,
  type CellId,
  type Lane,
  type Seat,
} from './board.ts';
import { COSTS } from './costs.ts';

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

/**
 * Pawns, in their owner's own frame (their Home Side at the bottom, forward is r falling).
 *
 * A pawn has two forward steps, to the two cells of the row ahead that touch its own: LEFT and
 * RIGHT. Its Lane is built from them by which side its Target is on, counted clockwise from
 * its own side:
 *
 *   1  the neighbour on its left: LEFT steps until q + r = 0, then a 60° turn to run along
 *      the row (q falling) into that neighbour's Back Row
 *   2  the far side on its left: always LEFT
 *   3  the opposite side: LEFT and RIGHT alternately
 *   4  the far side on its right: always RIGHT
 *   5  the neighbour on its right: RIGHT steps until q = 0, then a 60° turn to run along the
 *      row (q rising) into that neighbour's Back Row
 *
 * The two turn lines run from the centre to the corners the pawn's side shares with its
 * neighbours, so the Lanes of the home files nest round that corner: the file nearest the
 * corner turns first and arrives on the Back Row cell nearest the corner.
 */
const LEFT: Axial = [0, -1];
const RIGHT: Axial = [1, -1];
const RUN_LEFT: Axial = [-1, 0];
const RUN_RIGHT: Axial = [1, 0];
/** In the row ahead a pawn captures on the next cell out beyond each of its two steps. */
const CAPTURES: Axial[] = [
  [-1, -1],
  [2, -1],
];
/** After its turn, "ahead" is toward the side the pawn is running at. */
const CAPTURES_RUNNING_LEFT: Axial[] = [
  [-1, -1],
  [-1, 2],
];
const CAPTURES_RUNNING_RIGHT: Axial[] = [
  [2, -1],
  [-1, 2],
];

interface PawnStance {
  step: Axial;
  captures: Axial[];
  /** Its Facing, in degrees clockwise from its owner's straight ahead. */
  facing: number;
  turned: boolean;
}

/** How a pawn on a local cell of a Lane stands. `side` is its Target's, 1 to 5 as above. */
function stance([q, r]: Axial, side: number, lane: Lane): PawnStance {
  const ahead = { captures: CAPTURES, facing: 0, turned: false };
  switch (side) {
    case 1:
      return lane.turned || q + r <= 0
        ? { step: RUN_LEFT, captures: CAPTURES_RUNNING_LEFT, facing: 240, turned: true }
        : { step: LEFT, ...ahead };
    case 5:
      return lane.turned || q >= 0
        ? { step: RUN_RIGHT, captures: CAPTURES_RUNNING_RIGHT, facing: 120, turned: true }
        : { step: RIGHT, ...ahead };
    case 2:
      return { step: LEFT, ...ahead };
    case 4:
      return { step: RIGHT, ...ahead };
    default:
      return { step: lane.zig === 1 ? RIGHT : LEFT, ...ahead };
  }
}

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

  /**
   * The Regions: six wedges meeting at the centre cell, one behind each side. Seen from the
   * bottom side, its wedge is everything between the lines of cells from the centre to the
   * side's two corners, with the line on the left; the line on the right is the next wedge's.
   */
  const regionOf = (q: number, r: number): number | null => {
    for (let side = 0; side < 6; side++) {
      const [lq, lr] = turned([q, r], (6 - side) % 6);
      if (lq < 0 && lq + lr >= 0) return side;
    }
    return null;
  };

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
        // The centre cell, with its ring where the homes are the smaller ones.
        hill: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) <= (corners ? 0 : 1),
        region: regionOf(q, r),
        x: q + r / 2,
        y: (r * Math.sqrt(3)) / 2,
      };
      cells.push(cell);
      at.set(id, { cell, q, r });
    }
  }

  /** Which side a Lane's Target is on, counted clockwise from its owner's side: 1 to 5. */
  const sideOf = (lane: Pick<Lane, 'owner' | 'target'>) =>
    ((((sides[lane.target] ?? 0) - (sides[lane.owner] ?? 0)) % 6) + 6) % 6;
  /** A pawn on a cell of its Lane, worked out in its owner's frame and turned back to the board's. */
  const pawn = (from: CellId, lane: Lane) => {
    const here = at.get(from);
    if (!here) return null;
    const side = sides[lane.owner] ?? 0;
    const local = turned([here.q, here.r], (6 - side) % 6);
    const cellAt = ([dq, dr]: Axial): CellId | null => {
      const [q, r] = turned([local[0] + dq, local[1] + dr], side);
      return exists(q, r) ? hexId(q, r) : null;
    };
    return { ...stance(local, sideOf(lane), lane), local, cellAt };
  };

  const offset = (from: CellId, d: Axial | undefined): CellId | null => {
    const here = at.get(from);
    if (!here || !d) return null;
    const [q, r] = [here.q + d[0], here.r + d[1]];
    return exists(q, r) ? hexId(q, r) : null;
  };

  return {
    players: sides.length,
    cells,
    // The wedge behind a Player's side is theirs as the game starts.
    regions: gatherRegions(
      cells,
      Array.from({ length: 6 }, (_, side) => (sides.includes(side) ? sides.indexOf(side) : null)),
    ),
    rookHeadings: 6,
    bishopHeadings: 6,
    // A knight has twelve landing cells here, and costs one more.
    costs: { ...COSTS, knight: 4 },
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
    lanes: (owner) =>
      sides.flatMap((_, target): Lane[] => {
        if (target === owner) return [];
        // To the opposite side the owner also chooses which step comes first.
        return sideOf({ owner, target }) === 3
          ? [
              { owner, target, zig: 0 },
              { owner, target, zig: 1 },
            ]
          : [{ owner, target }];
      }),
    advance: (from, to, lane) => {
      const stood = pawn(from, lane);
      const stands = pawn(to, lane);
      if (!stood || !stands) return lane;
      const next: Lane = { ...lane };
      if (stands.turned) next.turned = true;
      // Alternating: the next step goes to the other side from the move just made, a capture
      // to the left counting as a move to the left. Two steps at once leave it where it was.
      const single = stood.local[1] - stands.local[1] === 1;
      if (lane.zig !== undefined && single) next.zig = stands.local[0] > stood.local[0] ? 0 : 1;
      return next;
    },
    pawnStep: (from, lane) => {
      const p = pawn(from, lane);
      return p ? p.cellAt(p.step) : null;
    },
    pawnCaptures: (from, lane) => {
      const p = pawn(from, lane);
      return p ? p.captures.map(p.cellAt).filter((id) => id !== null) : [];
    },
    rowsFrom: (cell, seat) => {
      const here = at.get(cell);
      if (!here) return Infinity;
      // In the seat's own frame its Back Row is the row r = RADIUS.
      return RADIUS - turned([here.q, here.r], (6 - (sides[seat] ?? 0)) % 6)[1];
    },
    pawnFacing: (cell, lane) =>
      ((pawn(cell, lane)?.facing ?? 0) + (sides[lane.owner] ?? 0) * 60) % 360,
  };
}

/** Three Players sit on alternate sides and keep the full two rows. */
export const threePlayerBoard = (): Board => hexBoard([0, 2, 4], true);
/** Five Players leave one side empty; every home has the six-player shape all the same. */
export const fivePlayerBoard = (): Board => hexBoard([0, 1, 2, 3, 4], false);
export const sixPlayerBoard = (): Board => hexBoard([0, 1, 2, 3, 4, 5], false);
