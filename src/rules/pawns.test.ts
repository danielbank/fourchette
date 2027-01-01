import { describe, expect, it } from 'vitest';
import { createBoard, lanePath, legalMoves, viewFor, type GameState, type Move } from './index.ts';
import { act, position, sq } from './testing.ts';

/** Seats at four Players, clockwise from seat 0 at the bottom. */
const LEFT = 1;
const OPPOSITE = 2;
const RIGHT = 3;

const from = (g: GameState, cell: string): Move[] => legalMoves(g).filter((m) => m.from === cell);
const move = (seat: number, m: Partial<Move> & { from: string; to: string }) =>
  [`p${seat}`, { type: 'move', ...m }] as [string, { type: 'move' } & typeof m];

/** Walks an unblocked pawn of seat 0 from a cell to the end of its Lane. */
function walk(start: string, target: number): string[] {
  return lanePath(createBoard(4), start, { owner: 0, target });
}

describe('Lanes on the four-player board', () => {
  it('to the Player opposite, a pawn runs straight up its file to their Back Row', () => {
    const path = walk(sq(5, 1), OPPOSITE);
    expect(path).toHaveLength(13);
    expect(path.at(-1)).toBe(sq(5, 13));
    expect(new Set(path.map((c) => c.split(',')[0]))).toEqual(new Set(['5']));
  });

  it.each([3, 4, 5, 6, 7, 8, 9, 10])(
    'a pawn on column %i heading left turns at row 13−c and runs into the left Back Row',
    (c) => {
      const path = walk(sq(c, 1), LEFT);
      const turn = sq(c, 13 - c);
      expect(path).toContain(turn);
      // Up its column to the turn, then along that row to column 0.
      expect(path.slice(0, path.indexOf(turn) + 1).every((id) => id.startsWith(`${c},`))).toBe(
        true,
      );
      expect(path.slice(path.indexOf(turn)).every((id) => id.endsWith(`,${13 - c}`))).toBe(true);
      expect(path.at(-1)).toBe(sq(0, 13 - c));
    },
  );

  it.each([3, 4, 5, 6, 7, 8, 9, 10])(
    'a pawn on column %i heading right turns at row c and runs into the right Back Row',
    (c) => {
      const path = walk(sq(c, 1), RIGHT);
      const turn = sq(c, c);
      expect(path.slice(0, path.indexOf(turn) + 1).every((id) => id.startsWith(`${c},`))).toBe(
        true,
      );
      expect(path.slice(path.indexOf(turn)).every((id) => id.endsWith(`,${c}`))).toBe(true);
      expect(path.at(-1)).toBe(sq(13, c));
    },
  );

  it('the Lanes to a neighbour are nested: each column turns on its own row and ends on its own cell', () => {
    for (const target of [LEFT, RIGHT]) {
      const ends = [3, 4, 5, 6, 7, 8, 9, 10].map((c) => walk(sq(c, 0), target).at(-1));
      expect(new Set(ends).size).toBe(8);
      const board = createBoard(4);
      for (const end of ends)
        expect(board.cell(end!)).toMatchObject({ home: target, backRow: true });
    }
  });

  it('every seat has the same Lanes, turned with its side', () => {
    const board = createBoard(4);
    // Seat 1 sits on the left and marches right; its left-hand neighbour is seat 2 at the top.
    const path = lanePath(board, sq(1, 6), { owner: 1, target: 2 });
    // In seat 1's own frame that pawn is on column 7, so it turns after six steps.
    expect(path).toContain(sq(6, 6));
    expect(path.at(-1)).toBe(sq(6, 13));
  });

  it('a Lane that runs off an edge dead-ends', () => {
    // In the left arm, heading for the Player opposite: the column stops at row 10.
    expect(walk(sq(1, 8), OPPOSITE)).toEqual([sq(1, 8), sq(1, 9), sq(1, 10)]);
  });
});

describe('Steering', () => {
  const home = { [sq(5, 1)]: ['pawn', 0], [sq(9, 9)]: ['king', 2] } as const;

  it('a pawn that has not moved may be steered to any other Player’s Home Side', () => {
    const moves = from(position(4, { ...home }), sq(5, 1));
    expect(new Set(moves.map((m) => m.target))).toEqual(new Set([LEFT, OPPOSITE, RIGHT]));
    // One step or two, whichever Lane is picked.
    for (const target of [LEFT, OPPOSITE, RIGHT]) {
      expect(moves.filter((m) => m.target === target).map((m) => m.to)).toEqual([
        sq(5, 2),
        sq(5, 3),
      ]);
    }
  });

  it('the first move commits the Target, and it never changes', () => {
    let g = position(4, { ...home });
    g = act(g, move(0, { from: sq(5, 1), to: sq(5, 2), target: LEFT }));
    expect(g.game?.pieces[sq(5, 2)]).toMatchObject({ type: 'pawn', target: LEFT });
    g = { ...g, game: { ...g.game!, turn: 0 } };
    const next = from(g, sq(5, 2));
    expect(next).toEqual([{ from: sq(5, 2), to: sq(5, 3), capture: false }]);
    expect(() => act(g, move(0, { from: sq(5, 2), to: sq(5, 3), target: RIGHT }))).toThrow(
      /not legal/i,
    );
  });

  it('a first move must say which Target it commits to', () => {
    expect(() => act(position(4, { ...home }), move(0, { from: sq(5, 1), to: sq(5, 2) }))).toThrow(
      /target/i,
    );
    expect(() =>
      act(position(4, { ...home }), move(0, { from: sq(5, 1), to: sq(5, 2), target: 0 })),
    ).toThrow(/not legal/i);
  });

  it('the double step is only the first move, and may go round the turn', () => {
    // Column 3 heading right turns at row 3: from row 2 the two steps are up, then right.
    const g = position(4, { [sq(3, 2)]: ['pawn', 0] });
    expect(
      from(g, sq(3, 2))
        .filter((m) => m.target === RIGHT)
        .map((m) => m.to),
    ).toEqual([sq(3, 3), sq(4, 3)]);
    const steered = position(4, { [sq(3, 2)]: { type: 'pawn', owner: 0, target: RIGHT } });
    expect(from(steered, sq(3, 2)).map((m) => m.to)).toEqual([sq(3, 3)]);
  });

  it('a first move that is a capture commits the Target and gives up the double step', () => {
    let g = position(
      4,
      { [sq(5, 1)]: ['pawn', 0], [sq(6, 2)]: ['knight', 3], [sq(9, 9)]: ['king', 2] },
      { round: 2 },
    );
    const captures = from(g, sq(5, 1)).filter((m) => m.capture);
    expect(new Set(captures.map((m) => m.target))).toEqual(new Set([LEFT, OPPOSITE, RIGHT]));
    g = act(g, move(0, { from: sq(5, 1), to: sq(6, 2), target: LEFT }));
    expect(g.game?.pieces[sq(6, 2)]).toMatchObject({ type: 'pawn', target: LEFT });
    g = { ...g, game: { ...g.game!, turn: 0 } };
    expect(from(g, sq(6, 2)).map((m) => m.to)).toEqual([sq(6, 3)]);
  });

  it('on the two-player board there is one Lane and nothing to choose', () => {
    let g = position(2, { [sq(3, 1)]: ['pawn', 0], [sq(7, 7)]: ['king', 1] });
    expect(from(g, sq(3, 1)).map((m) => m.target)).toEqual([1, 1]);
    g = act(g, move(0, { from: sq(3, 1), to: sq(3, 3) }));
    expect(g.game?.pieces[sq(3, 3)]).toMatchObject({ target: 1 });
  });
});

describe('Following a Lane', () => {
  it('after a capture the pawn follows the Lane from its new cell to the same Target', () => {
    // Heading left on column 6 (turn at row 7); a capture moves it to column 5 (turn at row 8).
    let g = position(
      4,
      { [sq(6, 4)]: { type: 'pawn', owner: 0, target: LEFT }, [sq(5, 5)]: ['knight', 2] },
      { round: 2 },
    );
    g = act(g, move(0, { from: sq(6, 4), to: sq(5, 5) }));
    expect(g.game?.pieces[sq(5, 5)]).toMatchObject({ type: 'pawn', target: LEFT });
    const path = walk(sq(5, 5), LEFT);
    expect(path).toContain(sq(5, 8));
    expect(path).not.toContain(sq(5, 9));
    expect(path.at(-1)).toBe(sq(0, 8));
  });

  it('Lanes cross: on one cell a pawn that has turned runs on, and one that has not goes up', () => {
    // (5,7) is on column 5's way up to its turn at row 8, and on column 6's run left along row 7.
    const up = position(4, { [sq(5, 7)]: { type: 'pawn', owner: 0, target: LEFT } });
    expect(from(up, sq(5, 7)).map((m) => m.to)).toEqual([sq(5, 8)]);
    const across = position(4, {
      [sq(5, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
    });
    expect(from(across, sq(5, 7)).map((m) => m.to)).toEqual([sq(4, 7)]);
  });

  it('a pawn turns as it steps onto its turn cell, and stays turned', () => {
    let g = position(4, {
      [sq(6, 6)]: { type: 'pawn', owner: 0, target: LEFT },
      [sq(9, 9)]: ['king', 2],
    });
    g = act(g, move(0, { from: sq(6, 6), to: sq(6, 7) }));
    expect(g.game?.pieces[sq(6, 7)]).toMatchObject({ target: LEFT, turned: true });
    g = { ...g, game: { ...g.game!, turn: 0 } };
    g = act(g, move(0, { from: sq(6, 7), to: sq(5, 7) }));
    expect(g.game?.pieces[sq(5, 7)]).toMatchObject({ target: LEFT, turned: true });
  });

  it('a capture that lands past the new column’s turn leaves the pawn turned', () => {
    // Column 7 turns at row 6; capturing from (6,6) onto (7,7) is already beyond it.
    let g = position(
      4,
      { [sq(6, 6)]: { type: 'pawn', owner: 0, target: LEFT }, [sq(7, 7)]: ['knight', 2] },
      { round: 2 },
    );
    g = act(g, move(0, { from: sq(6, 6), to: sq(7, 7) }));
    expect(g.game?.pieces[sq(7, 7)]).toMatchObject({ turned: true });
    expect(walk(sq(7, 7), LEFT).at(-1)).toBe(sq(0, 7));
  });

  it('a pawn captures on the two forward diagonals of its Facing', () => {
    const up = position(
      4,
      {
        [sq(6, 4)]: { type: 'pawn', owner: 0, target: LEFT },
        [sq(5, 5)]: ['rook', 1],
        [sq(7, 5)]: ['rook', 2],
        [sq(5, 3)]: ['rook', 3],
      },
      { round: 2 },
    );
    expect(
      from(up, sq(6, 4))
        .filter((m) => m.capture)
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(5, 5), sq(7, 5)]);
    // Past its turn (row 7 on column 6) it runs left, and attacks up-left and down-left.
    const turned = position(
      4,
      {
        [sq(5, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
        [sq(4, 8)]: ['rook', 1],
        [sq(4, 6)]: ['rook', 2],
        [sq(6, 8)]: ['rook', 3],
      },
      { round: 2 },
    );
    expect(
      from(turned, sq(5, 7))
        .filter((m) => m.capture)
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(4, 6), sq(4, 8)]);
  });

  it('a piece on the next Lane cell blocks the pawn, whoever owns it', () => {
    const g = position(4, {
      [sq(5, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
      [sq(4, 7)]: ['knight', 0],
    });
    expect(from(g, sq(5, 7))).toEqual([]);
  });

  it('a pawn on a Lane that dead-ends is stuck until a capture moves it', () => {
    const pieces = { [sq(1, 10)]: { type: 'pawn', owner: 0, target: OPPOSITE } } as const;
    expect(from(position(4, { ...pieces }, { round: 2 }), sq(1, 10))).toEqual([]);
    // Nothing to take on (0,11) or (2,11): those cells are missing.
    const lower = position(
      4,
      { [sq(1, 8)]: { type: 'pawn', owner: 0, target: OPPOSITE }, [sq(2, 9)]: ['knight', 1] },
      { round: 2 },
    );
    expect(
      from(lower, sq(1, 8))
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(1, 9), sq(2, 9)]);
  });

  it('the pawn carries on to its Target after that Player is Eliminated', () => {
    const g = position(
      4,
      {
        [sq(5, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
        [sq(9, 9)]: ['king', 2],
      },
      { eliminated: [false, true, false, false] },
    );
    expect(from(g, sq(5, 7)).map((m) => m.to)).toEqual([sq(4, 7)]);
  });
});

describe('Promotion', () => {
  const pieces = {
    [sq(1, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
    [sq(9, 9)]: ['king', 2],
  } as const;

  it('a pawn reaching its Target’s Back Row promotes to queen, rook, bishop or knight', () => {
    const g = position(4, { ...pieces });
    const moves = from(g, sq(1, 7));
    expect(moves.map((m) => m.to)).toEqual([sq(0, 7), sq(0, 7), sq(0, 7), sq(0, 7)]);
    expect(moves.map((m) => m.promote)).toEqual(['queen', 'rook', 'bishop', 'knight']);
  });

  it('the move must say what it promotes to', () => {
    const g = position(4, { ...pieces });
    expect(() => act(g, move(0, { from: sq(1, 7), to: sq(0, 7) }))).toThrow(/promote/i);
    expect(() => act(g, move(0, { from: sq(1, 7), to: sq(0, 7), promote: 'king' }))).toThrow(
      /not legal/i,
    );
    const after = act(g, move(0, { from: sq(1, 7), to: sq(0, 7), promote: 'knight' }));
    expect(after.game?.pieces[sq(0, 7)]).toEqual({ type: 'knight', owner: 0 });
  });

  it('a pawn promotes by capturing onto the Back Row too', () => {
    const g = position(
      4,
      {
        [sq(1, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
        [sq(0, 8)]: ['rook', 1],
      },
      { round: 2 },
    );
    const capture = from(g, sq(1, 7)).filter((m) => m.capture);
    expect(capture.map((m) => m.promote)).toEqual(['queen', 'rook', 'bishop', 'knight']);
  });

  it('a pawn does not promote on a Back Row that is not its Target’s', () => {
    // Seat 0's pawn heading opposite, standing in the left Player's Home Side.
    const g = position(
      4,
      { [sq(1, 7)]: { type: 'pawn', owner: 0, target: OPPOSITE }, [sq(0, 8)]: ['rook', 1] },
      { round: 2 },
    );
    const moves = from(g, sq(1, 7));
    expect(moves.map((m) => m.to).sort()).toEqual([sq(0, 8), sq(1, 8)]);
    expect(moves.every((m) => m.promote === undefined)).toBe(true);
  });

  it('a promoted piece scores its own cost when captured', () => {
    let g = position(
      4,
      {
        [sq(1, 7)]: { type: 'pawn', owner: 0, target: LEFT, turned: true },
        [sq(0, 3)]: ['rook', 1],
        [sq(9, 9)]: ['king', 2],
        [sq(9, 3)]: ['king', 3],
      },
      { round: 2 },
    );
    g = act(g, move(0, { from: sq(1, 7), to: sq(0, 7), promote: 'queen' }));
    g = act(g, move(1, { from: sq(0, 3), to: sq(0, 7) }));
    expect(g.game?.scores).toEqual([0, 9, 0, 0]);
  });

  it('on the two-player board a pawn promotes on the far row', () => {
    const g = position(2, { [sq(2, 6)]: { type: 'pawn', owner: 0, target: 1 } });
    expect(from(g, sq(2, 6)).map((m) => m.promote)).toEqual(['queen', 'rook', 'bishop', 'knight']);
  });
});

describe('What other Players see', () => {
  const g = position(4, {
    [sq(5, 3)]: { type: 'pawn', owner: 0, target: LEFT },
    [sq(5, 8)]: { type: 'pawn', owner: 0, target: LEFT },
    [sq(6, 1)]: ['pawn', 0],
    [sq(9, 9)]: ['king', 2],
  });

  it('a pawn’s Target is in its owner’s view and nobody else’s', () => {
    expect(viewFor(g, 'p0').game?.pieces[sq(5, 3)]?.target).toBe(LEFT);
    for (const viewer of ['p1', 'p2', 'p3', 'watcher']) {
      const pieces = Object.values(viewFor(g, viewer).game!.pieces);
      expect(pieces.some((p) => 'target' in p)).toBe(false);
      expect(JSON.stringify(viewFor(g, viewer))).not.toContain('target');
    }
  });

  it('Targets are revealed to everyone when the game ends', () => {
    const ended: GameState = { ...g, phase: 'ended' };
    expect(viewFor(ended, 'p2').game?.pieces[sq(5, 3)]?.target).toBe(LEFT);
  });

  it('Facing is public, and differs from straight ahead only once a pawn has turned', () => {
    const view = viewFor(g, 'p2').game!;
    // Seat 0's straight ahead is 0°; a quarter-turn to the left is 270°.
    expect(view.pieces[sq(6, 1)]?.facing).toBe(0);
    expect(view.pieces[sq(5, 3)]?.facing).toBe(0);
    expect(view.pieces[sq(5, 8)]?.facing).toBe(270);
    expect(view.pieces[sq(9, 9)]?.facing).toBeUndefined();
  });

  it('a side Player’s unturned pawn faces the way their side faces', () => {
    const side = position(4, { [sq(1, 6)]: ['pawn', 1], [sq(12, 6)]: ['pawn', 3] });
    const view = viewFor(side, 'p0').game!;
    expect(view.pieces[sq(1, 6)]?.facing).toBe(90);
    expect(view.pieces[sq(12, 6)]?.facing).toBe(270);
  });
});
