import { describe, expect, it } from 'vitest';
import {
  createBoard,
  lanePath,
  legalMoves,
  viewFor,
  type GameState,
  type Lane,
  type Move,
} from './index.ts';
import { act, position, started } from './testing.ts';

/** Seat 0 sits at the bottom of the six-player board, so its own frame is the board's. */
const six = createBoard(6);
const hex = (q: number, r: number) => `${q},${r}`;
const HOME_FILES = [-5, -4, -3, -2, -1];

const from = (g: GameState, cell: string): Move[] => legalMoves(g).filter((m) => m.from === cell);
const move = (seat: number, m: Partial<Move> & { from: string; to: string }) =>
  [`p${seat}`, { type: 'move', ...m }] as [string, { type: 'move' } & typeof m];

describe('Lanes on the hexagon board', () => {
  it('at six Players a pawn has five Lanes, one to each other side', () => {
    const lanes = six.lanes(0);
    expect(new Set(lanes.map((l) => l.target))).toEqual(new Set([1, 2, 3, 4, 5]));
    // The Lane to the opposite side comes in two forms: which step is taken first.
    expect(lanes.filter((l) => l.target === 3).map((l) => l.zig)).toEqual([0, 1]);
    expect(lanes.filter((l) => l.target !== 3).every((l) => l.zig === undefined)).toBe(true);
    expect(lanes).toHaveLength(6);
  });

  it('at five Players a pawn has fewer Lanes only where a side has no Player', () => {
    const five = createBoard(5);
    const targets = (seat: number) => [...new Set(five.lanes(seat).map((l) => l.target))].sort();
    expect(targets(0)).toEqual([1, 2, 3, 4]);
    expect(targets(2)).toEqual([0, 1, 3, 4]);
    // Seats 1 and 2 face the empty side and seat 5's place across the board.
    expect(five.lanes(2).some((l) => l.zig !== undefined)).toBe(false);
    expect(five.lanes(0).filter((l) => l.zig !== undefined)).toHaveLength(2);
  });

  it('at three Players a pawn has the two slanting Lanes, to the two other Players', () => {
    const three = createBoard(3);
    expect(three.lanes(0)).toEqual([
      { owner: 0, target: 1 },
      { owner: 0, target: 2 },
    ]);
    // Always left reaches the Player on the upper left; always right, the upper right.
    expect(lanePath(three, hex(-3, 5), { owner: 0, target: 1 }).at(-1)).toBe(hex(-3, -3));
    expect(lanePath(three, hex(-3, 5), { owner: 0, target: 2 }).at(-1)).toBe(hex(6, -4));
  });

  it('a slanting Lane takes the same forward step every time, into a far side’s Back Row', () => {
    const left = lanePath(six, hex(-3, 6), { owner: 0, target: 2 });
    expect(left).toHaveLength(10);
    expect(left.every((id) => id.startsWith('-3,'))).toBe(true);
    expect(six.cell(left.at(-1)!)).toMatchObject({ home: 2, backRow: true });
    const right = lanePath(six, hex(-3, 6), { owner: 0, target: 4 });
    expect(right.slice(0, 3)).toEqual([hex(-3, 6), hex(-2, 5), hex(-1, 4)]);
    expect(six.cell(right.at(-1)!)).toMatchObject({ home: 4, backRow: true });
  });

  it('the Lane to the opposite side alternates the two forward steps, either one first', () => {
    const leftFirst = lanePath(six, hex(-3, 6), { owner: 0, target: 3, zig: 0 });
    expect(leftFirst.slice(0, 5)).toEqual([
      hex(-3, 6),
      hex(-3, 5),
      hex(-2, 4),
      hex(-2, 3),
      hex(-1, 2),
    ]);
    const rightFirst = lanePath(six, hex(-3, 6), { owner: 0, target: 3, zig: 1 });
    expect(rightFirst.slice(0, 5)).toEqual([
      hex(-3, 6),
      hex(-2, 5),
      hex(-2, 4),
      hex(-1, 3),
      hex(-1, 2),
    ]);
    for (const path of [leftFirst, rightFirst]) {
      expect(six.cell(path.at(-1)!)).toMatchObject({ home: 3, backRow: true });
    }
    // From the row in front the two forms arrive on neighbouring cells.
    expect(lanePath(six, hex(-3, 5), { owner: 0, target: 3, zig: 0 }).at(-1)).toBe(hex(2, -6));
    expect(lanePath(six, hex(-3, 5), { owner: 0, target: 3, zig: 1 }).at(-1)).toBe(hex(3, -6));
  });

  it.each(HOME_FILES)(
    'the hard arc to the left from file q = %i steps left to (q, −q), then runs into (−6, −q)',
    (q) => {
      const path = lanePath(six, hex(q, 6), { owner: 0, target: 1 });
      const turn = path.indexOf(hex(q, -q));
      expect(turn).toBe(6 + q);
      expect(path.slice(0, turn + 1).every((id) => id.startsWith(`${q},`))).toBe(true);
      expect(path.slice(turn).every((id) => id.endsWith(`,${-q}`))).toBe(true);
      expect(path.at(-1)).toBe(hex(-6, -q));
    },
  );

  it.each(HOME_FILES)(
    'the hard arc to the right from (%i, 6) steps right to q = 0, then runs into the right Back Row',
    (q) => {
      const row = q + 6;
      const path = lanePath(six, hex(q, 6), { owner: 0, target: 5 });
      expect(path).toContain(hex(0, row));
      expect(path.slice(path.indexOf(hex(0, row))).every((id) => id.endsWith(`,${row}`))).toBe(
        true,
      );
      expect(path.at(-1)).toBe(hex(6 - row, row));
    },
  );

  it.each([5, 6])(
    'at %i Players each hard arc ends on a distinct Back Row cell of the adjacent neighbour',
    (players) => {
      const board = createBoard(players);
      for (let owner = 0; owner < players; owner++) {
        const backRow = board.homeCells(owner).filter((id) => board.cell(id)?.backRow);
        for (const lane of board.lanes(owner)) {
          const gap = Math.abs(board.seatAngle(lane.target) - board.seatAngle(owner));
          if (gap !== 60 && gap !== 300) continue;
          const ends = backRow.map((start) => lanePath(board, start, lane).at(-1)!);
          expect(new Set(ends).size).toBe(5);
          for (const end of ends) {
            expect(board.cell(end)).toMatchObject({ home: lane.target, backRow: true });
          }
        }
      }
    },
  );

  it('pawns on the same file share a Lane, from the Back Row or the row in front', () => {
    const back = lanePath(six, hex(-3, 6), { owner: 0, target: 1 });
    const front = lanePath(six, hex(-3, 5), { owner: 0, target: 1 });
    expect(back.slice(1)).toEqual(front);
  });

  it('a Lane that runs into a neutral corner or an edge dead-ends there', () => {
    // File q = 0 slanting left reaches the corner cell between two sides, which is nobody's.
    const path = lanePath(six, hex(0, 3), { owner: 0, target: 2 });
    expect(path.at(-1)).toBe(hex(0, -6));
    expect(six.cell(hex(0, -6))?.home).toBeNull();
  });
});

describe('Hexagon pawns in play', () => {
  const king = { [hex(0, -2)]: ['king', 3] } as const;

  it('an unturned pawn attacks the same two cells whatever its Lane', () => {
    // Cells short of both turn lines, where no Lane has turned yet.
    for (const start of [hex(-3, 5), hex(-1, 6), hex(-2, 3)]) {
      const attacks = six.lanes(0).map((lane) => six.pawnCaptures(start, lane).sort().join(' '));
      expect(new Set(attacks).size).toBe(1);
    }
    // The next cell out on either side, in the row ahead.
    expect(six.pawnCaptures(hex(-3, 5), { owner: 0, target: 2 }).sort()).toEqual(
      [hex(-4, 4), hex(-1, 4)].sort(),
    );
  });

  it('on its first move a pawn is offered every Lane, with one or two steps along each', () => {
    const g = position(6, { [hex(-3, 5)]: ['pawn', 0], ...king });
    const moves = from(g, hex(-3, 5));
    const steps = (target: number, zig?: 0 | 1) =>
      moves.filter((m) => m.target === target && m.zig === zig).map((m) => m.to);
    expect(steps(1)).toEqual([hex(-3, 4), hex(-3, 3)]);
    expect(steps(2)).toEqual([hex(-3, 4), hex(-3, 3)]);
    expect(steps(3, 0)).toEqual([hex(-3, 4), hex(-2, 3)]);
    expect(steps(3, 1)).toEqual([hex(-2, 4), hex(-2, 3)]);
    expect(steps(4)).toEqual([hex(-2, 4), hex(-1, 3)]);
    expect(steps(5)).toEqual([hex(-2, 4), hex(-1, 3)]);
  });

  it('a first move to the opposite side must say which step comes first', () => {
    const g = position(6, { [hex(-3, 5)]: ['pawn', 0], ...king });
    expect(() => act(g, move(0, { from: hex(-3, 5), to: hex(-2, 3), target: 3 }))).toThrow(
      /which step/i,
    );
    const after = act(g, move(0, { from: hex(-3, 5), to: hex(-2, 3), target: 3, zig: 1 }));
    // Right then left, so the next step is to the right.
    expect(after.game?.pieces[hex(-2, 3)]).toEqual({ type: 'pawn', owner: 0, target: 3, zig: 1 });
  });

  it('an alternating pawn steps to the other side from its last move', () => {
    let g = position(6, { [hex(-3, 5)]: { type: 'pawn', owner: 0, target: 3, zig: 0 }, ...king });
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      const [m] = from(
        g,
        Object.keys(g.game!.pieces).find((c) => g.game!.pieces[c]?.owner === 0)!,
      );
      seen.push(m!.to);
      g = act(g, move(0, m!));
      g = { ...g, game: { ...g.game!, turn: 0 } };
    }
    expect(seen).toEqual([hex(-3, 4), hex(-2, 3), hex(-2, 2), hex(-1, 1)]);
  });

  it('after a capture an alternating pawn steps back the other way', () => {
    let g = position(
      6,
      {
        [hex(-3, 5)]: { type: 'pawn', owner: 0, target: 3, zig: 1 },
        [hex(-4, 4)]: ['knight', 2],
        ...king,
      },
      { round: 2 },
    );
    // It was about to step right; it captures to the left instead, so right comes next.
    g = act(g, move(0, { from: hex(-3, 5), to: hex(-4, 4) }));
    expect(g.game?.pieces[hex(-4, 4)]).toMatchObject({ target: 3, zig: 1 });
    g = { ...g, game: { ...g.game!, turn: 0 } };
    expect(from(g, hex(-4, 4)).map((m) => m.to)).toEqual([hex(-3, 3)]);
  });

  it('a pawn on a hard arc turns on its turn cell, and then attacks toward the side it runs at', () => {
    let g = position(
      6,
      { [hex(-3, 4)]: { type: 'pawn', owner: 0, target: 1 }, ...king },
      { round: 2 },
    );
    g = act(g, move(0, { from: hex(-3, 4), to: hex(-3, 3) }));
    expect(g.game?.pieces[hex(-3, 3)]).toMatchObject({ target: 1, turned: true });
    g = {
      ...g,
      game: {
        ...g.game!,
        turn: 0,
        pieces: {
          ...g.game!.pieces,
          [hex(-4, 2)]: { type: 'rook', owner: 1 },
          [hex(-4, 5)]: { type: 'rook', owner: 2 },
          [hex(-1, 2)]: { type: 'rook', owner: 4 },
        },
      },
    };
    const moves = from(g, hex(-3, 3));
    expect(moves.filter((m) => !m.capture).map((m) => m.to)).toEqual([hex(-4, 3)]);
    expect(
      moves
        .filter((m) => m.capture)
        .map((m) => m.to)
        .sort(),
    ).toEqual([hex(-4, 2), hex(-4, 5)].sort());
  });

  it('Facing changes only on the two hard arcs, after the turn', () => {
    const g = position(6, {
      [hex(-3, 5)]: ['pawn', 0],
      [hex(-2, 2)]: { type: 'pawn', owner: 0, target: 2 },
      [hex(-1, 2)]: { type: 'pawn', owner: 0, target: 3, zig: 0 },
      [hex(-4, 5)]: { type: 'pawn', owner: 0, target: 1 },
      [hex(-4, 3)]: { type: 'pawn', owner: 0, target: 1, turned: true },
      [hex(2, 3)]: { type: 'pawn', owner: 0, target: 5, turned: true },
      [hex(-5, 3)]: ['pawn', 1],
    });
    const view = viewFor(g, 'p3').game!;
    const facing = (cell: string) => view.pieces[cell]?.facing;
    expect([hex(-3, 5), hex(-2, 2), hex(-1, 2), hex(-4, 5)].map(facing)).toEqual([0, 0, 0, 0]);
    // Toward the neighbour's side: two sixths of a turn either way from straight ahead.
    expect(facing(hex(-4, 3))).toBe(240);
    expect(facing(hex(2, 3))).toBe(120);
    // Seat 1's straight ahead is a sixth of a turn round.
    expect(facing(hex(-5, 3))).toBe(60);
  });

  it('a pawn promotes on its Target’s Back Row, by a step or a capture', () => {
    const g = position(
      6,
      {
        [hex(-5, 3)]: { type: 'pawn', owner: 0, target: 1, turned: true },
        [hex(-6, 2)]: ['rook', 1],
        ...king,
      },
      { round: 2 },
    );
    const moves = from(g, hex(-5, 3));
    expect(new Set(moves.map((m) => m.to))).toEqual(new Set([hex(-6, 3), hex(-6, 2)]));
    expect(moves.every((m) => m.promote !== undefined)).toBe(true);
    expect(moves).toHaveLength(8);
  });

  it('other Players are never sent which step an alternating pawn takes next', () => {
    const g = position(6, { [hex(-1, 2)]: { type: 'pawn', owner: 0, target: 3, zig: 1 }, ...king });
    expect(viewFor(g, 'p0').game?.pieces[hex(-1, 2)]).toMatchObject({ target: 3, zig: 1 });
    const theirs = JSON.stringify(viewFor(g, 'p2').game?.pieces);
    expect(theirs).not.toContain('zig');
    expect(theirs).not.toContain('target');
  });

  it('a Lane is the same for every seat, turned to its side', () => {
    // Seat 2 sits on the upper left; its left-hand neighbour is seat 3 at the top.
    const start = six.homeCells(2)[2]!;
    const lane: Lane = { owner: 2, target: 3 };
    const end = lanePath(six, start, lane).at(-1)!;
    expect(six.cell(end)).toMatchObject({ home: 3, backRow: true });
    expect(six.pawnFacing(end, { ...lane, turned: true })).toBe((120 + 240) % 360);
  });
});

describe('Starting a game on the hexagon board', () => {
  it.each([
    [3, 15],
    [5, 9],
    [6, 9],
  ])('at %i Players each gets a force of %i filling their home, with a king', (players, size) => {
    const g = started(players);
    const board = createBoard(players);
    for (let seat = 0; seat < players; seat++) {
      const mine = Object.entries(g.game!.pieces).filter(([, p]) => p.owner === seat);
      expect(mine).toHaveLength(size);
      expect(mine.every(([cell]) => board.cell(cell)?.home === seat)).toBe(true);
      expect(mine.filter(([, p]) => p.type === 'king')).toHaveLength(1);
      // Pawns stand on the row in front.
      for (const [cell, p] of mine) expect(p.type === 'pawn').toBe(!board.cell(cell)?.backRow);
    }
  });

  it('a knight is worth 4 on the hexagon board and 3 on the square boards', () => {
    expect(createBoard(6).costs.knight).toBe(4);
    expect(createBoard(3).costs.knight).toBe(4);
    expect(createBoard(4).costs).toMatchObject({
      knight: 3,
      pawn: 1,
      bishop: 3,
      rook: 5,
      queen: 9,
    });
    let g = position(
      6,
      { [hex(0, 0)]: ['rook', 0], [hex(0, -3)]: ['knight', 3], [hex(3, -5)]: ['king', 3] },
      { round: 2 },
    );
    g = act(g, move(0, { from: hex(0, 0), to: hex(0, -3) }));
    expect(g.game?.scores[0]).toBe(4);
  });
});
