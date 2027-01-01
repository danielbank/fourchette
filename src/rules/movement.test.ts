import { describe, expect, it } from 'vitest';
import { createBoard, movesFrom, type Piece, type PieceType, type Position } from './index.ts';

const sq = (col: number, row: number) => `${col},${row}`;

function position(pieces: Record<string, [PieceType, number]>): Position {
  const out: Record<string, Piece> = {};
  for (const [cell, [type, owner]] of Object.entries(pieces)) out[cell] = { type, owner };
  return { pieces: out };
}

function targets(players: number, pos: Position, from: string): string[] {
  return movesFrom(createBoard(players), pos, from)
    .map((m) => m.to)
    .sort();
}

describe('The 8×8 board', () => {
  const board = createBoard(2);

  it('has 64 cells in two shades and two 16-cell homes, each with a back row of eight', () => {
    expect(board.cells).toHaveLength(64);
    expect(new Set(board.cells.map((c) => c.shade))).toEqual(new Set([0, 1]));
    for (const seat of [0, 1]) {
      const home = board.cells.filter((c) => c.home === seat);
      expect(home).toHaveLength(16);
      expect(home.filter((c) => c.backRow)).toHaveLength(8);
    }
    expect(board.cell(sq(0, 0))).toMatchObject({ home: 0, backRow: true });
    expect(board.cell(sq(0, 1))).toMatchObject({ home: 0, backRow: false });
    expect(board.cell(sq(7, 7))).toMatchObject({ home: 1, backRow: true });
    expect(board.cell(sq(4, 4))).toMatchObject({ home: null, backRow: false });
  });

  it.each([
    ['rook', 14],
    ['bishop', 13],
    ['queen', 27],
    ['knight', 8],
    ['king', 8],
  ] as const)('a %s alone on d4 has %i moves, as in chess', (type, count) => {
    expect(targets(2, position({ [sq(3, 3)]: [type, 0] }), sq(3, 3))).toHaveLength(count);
  });

  it.each([
    ['rook', 14],
    ['bishop', 7],
    ['queen', 21],
    ['knight', 2],
    ['king', 3],
  ] as const)('a %s alone on a1 has %i moves, as in chess', (type, count) => {
    expect(targets(2, position({ [sq(0, 0)]: [type, 0] }), sq(0, 0))).toHaveLength(count);
  });

  it('a knight on d4 lands on the eight chess cells', () => {
    expect(targets(2, position({ [sq(3, 3)]: ['knight', 0] }), sq(3, 3))).toEqual(
      [sq(1, 2), sq(1, 4), sq(2, 1), sq(2, 5), sq(4, 1), sq(4, 5), sq(5, 2), sq(5, 4)].sort(),
    );
  });

  it('a bishop stays on its shade', () => {
    const from = board.cell(sq(2, 0));
    for (const to of targets(2, position({ [sq(2, 0)]: ['bishop', 0] }), sq(2, 0))) {
      expect(board.cell(to)?.shade).toBe(from?.shade);
    }
  });

  it('a sliding piece stops before its own piece and on an enemy piece, which it captures', () => {
    const pos = position({
      [sq(0, 0)]: ['rook', 0],
      [sq(0, 3)]: ['knight', 0],
      [sq(4, 0)]: ['knight', 1],
    });
    const moves = movesFrom(board, pos, sq(0, 0));
    expect(moves.map((m) => m.to).sort()).toEqual(
      [sq(0, 1), sq(0, 2), sq(1, 0), sq(2, 0), sq(3, 0), sq(4, 0)].sort(),
    );
    expect(moves.filter((m) => m.capture).map((m) => m.to)).toEqual([sq(4, 0)]);
  });

  it('a knight jumps over pieces', () => {
    const pos = position({
      [sq(1, 0)]: ['knight', 0],
      [sq(0, 1)]: ['rook', 0],
      [sq(1, 1)]: ['rook', 0],
      [sq(2, 1)]: ['rook', 0],
    });
    expect(targets(2, pos, sq(1, 0))).toEqual([sq(0, 2), sq(2, 2), sq(3, 1)].sort());
  });

  it('a king cannot step onto its own piece but captures an enemy beside it', () => {
    const pos = position({
      [sq(4, 0)]: ['king', 0],
      [sq(3, 0)]: ['queen', 0],
      [sq(5, 0)]: ['queen', 1],
    });
    const moves = movesFrom(board, pos, sq(4, 0));
    expect(moves.map((m) => m.to)).not.toContain(sq(3, 0));
    expect(moves.find((m) => m.to === sq(5, 0))?.capture).toBe(true);
  });

  it('there is no castling: a king with a rook on its row only steps', () => {
    const pos = position({
      [sq(4, 0)]: ['king', 0],
      [sq(7, 0)]: ['rook', 0],
      [sq(0, 0)]: ['rook', 0],
    });
    expect(targets(2, pos, sq(4, 0))).toHaveLength(5);
  });

  it('an empty cell or a cell off the board has no moves', () => {
    expect(movesFrom(board, position({}), sq(3, 3))).toEqual([]);
    expect(movesFrom(board, position({}), sq(9, 9))).toEqual([]);
  });
});

describe('The four-player board', () => {
  const board = createBoard(4);

  it('has 160 cells: 14×14 with each 3×3 corner missing', () => {
    expect(board.cells).toHaveLength(160);
    for (const [c, r] of [
      [0, 0],
      [2, 2],
      [13, 0],
      [11, 2],
      [0, 13],
      [2, 11],
      [13, 13],
      [11, 11],
    ] as const) {
      expect(board.cell(sq(c, r))).toBeUndefined();
    }
    expect(board.cell(sq(3, 0))).toBeDefined();
    expect(board.cell(sq(0, 3))).toBeDefined();
  });

  it('has four 16-cell homes, two rows of eight on each side, clockwise from the bottom', () => {
    for (const seat of [0, 1, 2, 3]) {
      const home = board.cells.filter((c) => c.home === seat);
      expect(home).toHaveLength(16);
      expect(home.filter((c) => c.backRow)).toHaveLength(8);
    }
    expect(board.cell(sq(3, 0))).toMatchObject({ home: 0, backRow: true });
    expect(board.cell(sq(10, 1))).toMatchObject({ home: 0, backRow: false });
    expect(board.cell(sq(0, 5))).toMatchObject({ home: 1, backRow: true });
    expect(board.cell(sq(6, 13))).toMatchObject({ home: 2, backRow: true });
    expect(board.cell(sq(13, 8))).toMatchObject({ home: 3, backRow: true });
    expect(board.cell(sq(12, 8))).toMatchObject({ home: 3, backRow: false });
  });

  it('a rook stops at a missing corner', () => {
    // Along the bottom row the corner is next door; up the left edge it is three cells away.
    expect(targets(4, position({ [sq(3, 0)]: ['rook', 0] }), sq(3, 0))).not.toContain(sq(2, 0));
    const up = targets(4, position({ [sq(0, 5)]: ['rook', 0] }), sq(0, 5)).filter((t) =>
      t.startsWith('0,'),
    );
    expect(up.sort()).toEqual(
      [sq(0, 3), sq(0, 4), sq(0, 6), sq(0, 7), sq(0, 8), sq(0, 9), sq(0, 10)].sort(),
    );
  });

  it('a bishop stops at a missing corner', () => {
    const t = targets(4, position({ [sq(4, 4)]: ['bishop', 0] }), sq(4, 4));
    expect(t).toContain(sq(3, 3));
    expect(t).not.toContain(sq(2, 2));
    expect(t).toContain(sq(10, 10));
    expect(t).not.toContain(sq(11, 11));
  });

  it('a knight cannot land on a missing corner cell', () => {
    expect(targets(4, position({ [sq(3, 1)]: ['knight', 0] }), sq(3, 1))).toEqual(
      [sq(2, 3), sq(4, 3), sq(5, 0), sq(5, 2)].sort(),
    );
  });

  it('a queen in the middle has longer lines than on the 8×8 board', () => {
    expect(targets(4, position({ [sq(6, 6)]: ['queen', 0] }), sq(6, 6)).length).toBeGreaterThan(27);
  });

  it('pieces of different Players capture each other whoever they are', () => {
    const pos = position({ [sq(6, 6)]: ['rook', 1], [sq(6, 9)]: ['pawn', 3] });
    const moves = movesFrom(board, pos, sq(6, 6));
    expect(moves.find((m) => m.to === sq(6, 9))?.capture).toBe(true);
    expect(moves.map((m) => m.to)).not.toContain(sq(6, 10));
  });
});

describe('Boards by Player count', () => {
  it('two Players get the 8×8 board and four the 14×14', () => {
    expect(createBoard(2).cells).toHaveLength(64);
    expect(createBoard(4).cells).toHaveLength(160);
  });

  it('a count with no board yet is refused', () => {
    expect(() => createBoard(7)).toThrow();
  });
});

describe('The board interface', () => {
  it('is all the movement code knows: it imports no board shape', async () => {
    const { readFile } = await import('node:fs/promises');
    const source = await readFile(new URL('./movement.ts', import.meta.url), 'utf8');
    const imports = [...source.matchAll(/from '(.+?)'/g)].map((m) => m[1]);
    expect(imports).toEqual(['./board.ts']);
  });
});
