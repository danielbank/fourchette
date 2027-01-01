import { describe, expect, it } from 'vitest';
import { createBoard, movesFrom, type Board, type PieceType, type Position } from './index.ts';

const CENTRE = '0,0';

function alone(type: PieceType, cell: string): Position {
  return { pieces: { [cell]: { type, owner: 0 } } };
}

function targets(board: Board, pos: Position, from: string): string[] {
  return movesFrom(board, pos, from).map((m) => m.to);
}

/** A home's cells as its own Player sees them: turned so that their side is at the bottom. */
function shape(board: Board, seat: number): string[] {
  const a = (-board.seatAngle(seat) * Math.PI) / 180;
  return board
    .homeCells(seat)
    .map((id) => board.cell(id)!)
    .map((c) => {
      const x = c.x * Math.cos(a) - c.y * Math.sin(a);
      const y = c.x * Math.sin(a) + c.y * Math.cos(a);
      // Rounded to hundredths, with −0 folded into 0.
      const r = (v: number) => (Math.round(v * 100) + 0) / 100 || 0;
      return `${r(x)},${r(y)},${c.backRow ? 'back' : 'front'}`;
    });
}

describe.each([3, 5, 6])('The hexagon board for %i Players', (players) => {
  const board = createBoard(players);

  it('has 127 cells, 7 to a side, in three shades', () => {
    expect(board.cells).toHaveLength(127);
    const shades = [0, 1, 2].map((s) => board.cells.filter((c) => c.shade === s).length);
    expect(shades.sort()).toEqual([42, 42, 43]);
    // The outermost ring has six sides of seven cells sharing their corners.
    const rim = board.cells.filter((c) =>
      Array.from({ length: board.rookHeadings }, (_, h) => board.rookStep(c.id, h)).includes(null),
    );
    expect(rim).toHaveLength(36);
  });

  it('every cell is drawn one cell apart from its rook neighbours', () => {
    const c = board.cell(CENTRE)!;
    for (let h = 0; h < board.rookHeadings; h++) {
      const n = board.cell(board.rookStep(CENTRE, h)!)!;
      expect(Math.hypot(n.x - c.x, n.y - c.y)).toBeCloseTo(1);
    }
    expect(board.cellCorners).toHaveLength(6);
  });

  it('every home has the same shape, turned to its own side', () => {
    const first = shape(board, 0);
    for (let seat = 1; seat < players; seat++) expect(shape(board, seat)).toEqual(first);
  });

  it('a home’s cells run along the bottom edge as its Player sees it, Back Row outermost', () => {
    const cells = board.homeCells(0).map((id) => board.cell(id)!);
    const lowest = Math.max(...board.cells.map((c) => c.y));
    for (const c of cells) {
      expect(c.home).toBe(0);
      expect(c.y).toBeCloseTo(c.backRow ? lowest : lowest - Math.sqrt(3) / 2);
    }
    // Left to right within each row.
    const back = cells.filter((c) => c.backRow).map((c) => c.x);
    expect(back).toEqual([...back].sort((a, b) => a - b));
  });
});

describe('Homes on the hexagon board', () => {
  it('at three Players each home is the full two rows of its side: 7 + 8', () => {
    const board = createBoard(3);
    for (const seat of [0, 1, 2]) {
      const home = board.cells.filter((c) => c.home === seat);
      expect(home).toHaveLength(15);
      expect(home.filter((c) => c.backRow)).toHaveLength(7);
    }
    expect([0, 1, 2].map((s) => board.seatAngle(s))).toEqual([0, 120, 240]);
  });

  it.each([5, 6])('at %i Players each home is 5 + 4, its corner cells left neutral', (players) => {
    const board = createBoard(players);
    for (let seat = 0; seat < players; seat++) {
      const home = board.cells.filter((c) => c.home === seat);
      expect(home).toHaveLength(9);
      expect(home.filter((c) => c.backRow)).toHaveLength(5);
    }
    expect(board.seatAngle(1)).toBe(60);
  });

  it('at six Players the six corners and the cell inside each belong to nobody', () => {
    const board = createBoard(6);
    expect(board.cells.filter((c) => c.home !== null)).toHaveLength(54);
    for (const corner of ['-6,6', '0,6', '6,0', '6,-6', '0,-6', '-6,0']) {
      expect(board.cell(corner)).toMatchObject({ home: null, backRow: false });
    }
    // The outer two rings hold 66 cells; the twelve that are not home are the corners.
    const outer = board.cells.filter((c) => Math.hypot(c.x, c.y) > 4.3);
    expect(outer.filter((c) => c.home === null)).toHaveLength(12);
  });

  it('at five Players one side is empty, and is ordinary open board', () => {
    const board = createBoard(5);
    expect(board.cells.filter((c) => c.home !== null)).toHaveLength(45);
    expect(new Set(board.cells.map((c) => c.home))).toEqual(new Set([null, 0, 1, 2, 3, 4]));
    expect(board.homeCells(5)).toEqual([]);
    expect([0, 1, 2, 3, 4].map((s) => board.seatAngle(s))).toEqual([0, 60, 120, 180, 240]);
  });

  it('seats run clockwise from seat 0 at the bottom: the next home is down and to the left', () => {
    const board = createBoard(6);
    const centre = (seat: number) => {
      const cells = board.homeCells(seat).map((id) => board.cell(id)!);
      return {
        x: cells.reduce((s, c) => s + c.x, 0) / cells.length,
        y: cells.reduce((s, c) => s + c.y, 0) / cells.length,
      };
    };
    expect(centre(0).x).toBeCloseTo(0);
    expect(centre(0).y).toBeGreaterThan(4);
    expect(centre(1).x).toBeLessThan(-3);
    expect(centre(1).y).toBeGreaterThan(2);
    expect(centre(3).y).toBeLessThan(-4);
  });
});

describe('Piece movement on the hexagon board', () => {
  const board = createBoard(6);

  it('a rook moves through cell edges, in six directions', () => {
    const moves = targets(board, alone('rook', CENTRE), CENTRE);
    expect(moves).toHaveLength(36);
    expect(board.rookHeadings).toBe(6);
    // One step away along every heading is a touching cell.
    const near = Array.from({ length: 6 }, (_, h) => board.rookStep(CENTRE, h));
    expect(new Set(near).size).toBe(6);
  });

  it('a bishop moves through cell corners, in six directions', () => {
    expect(targets(board, alone('bishop', CENTRE), CENTRE)).toHaveLength(18);
    const c = board.cell(CENTRE)!;
    for (let h = 0; h < board.bishopHeadings; h++) {
      const n = board.cell(board.bishopStep(CENTRE, h)!)!;
      expect(Math.hypot(n.x - c.x, n.y - c.y)).toBeCloseTo(Math.sqrt(3));
    }
  });

  it('a bishop never leaves its shade', () => {
    for (const start of board.cells) {
      for (const to of targets(board, alone('bishop', start.id), start.id)) {
        expect(board.cell(to)?.shade).toBe(start.shade);
      }
    }
  });

  it('three bishops cover the board: each reaches every cell of its shade', () => {
    for (const shade of [0, 1, 2] as const) {
      const start = board.cells.find((c) => c.shade === shade)!;
      const seen = new Set([start.id]);
      const queue = [start.id];
      while (queue.length) {
        for (const to of targets(board, alone('bishop', queue[0]!), queue.shift()!)) {
          if (!seen.has(to)) queue.push(to);
          seen.add(to);
        }
      }
      expect(seen.size).toBe(board.cells.filter((c) => c.shade === shade).length);
    }
  });

  it('a queen moves as both, and a king one step of either', () => {
    expect(targets(board, alone('queen', CENTRE), CENTRE)).toHaveLength(54);
    expect(targets(board, alone('king', CENTRE), CENTRE)).toHaveLength(12);
  });

  it('a knight in the centre has twelve moves: two steps straight, then one to either side', () => {
    const moves = targets(board, alone('knight', CENTRE), CENTRE);
    expect(new Set(moves).size).toBe(12);
    const c = board.cell(CENTRE)!;
    for (const to of moves) {
      const n = board.cell(to)!;
      expect(Math.hypot(n.x - c.x, n.y - c.y)).toBeCloseTo(Math.sqrt(7));
    }
  });

  it('a knight in a corner has fewer landing cells', () => {
    expect(targets(board, alone('knight', '-6,6'), '-6,6')).toHaveLength(4);
  });

  it('sliding pieces stop before their own piece and on an enemy piece', () => {
    const pos: Position = {
      pieces: {
        [CENTRE]: { type: 'queen', owner: 0 },
        '2,0': { type: 'knight', owner: 0 },
        '-2,0': { type: 'knight', owner: 1 },
        '2,-4': { type: 'pawn', owner: 2 },
      },
    };
    const moves = movesFrom(board, pos, CENTRE);
    const to = moves.map((m) => m.to);
    expect(to).toContain('1,0');
    expect(to).not.toContain('2,0');
    expect(to).not.toContain('3,0');
    expect(to).toContain('-2,0');
    expect(to).not.toContain('-3,0');
    // (1,−2) and (2,−4) lie on one bishop line from the centre.
    expect(
      moves
        .filter((m) => m.capture)
        .map((m) => m.to)
        .sort(),
    ).toEqual(['-2,0', '2,-4']);
    expect(to).not.toContain('3,-6');
  });
});
