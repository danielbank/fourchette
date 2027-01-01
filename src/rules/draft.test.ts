import { describe, expect, it } from 'vitest';
import { createBoard, viewFor, type Force, type GameState } from './index.ts';
import { act, lobby } from './testing.ts';

type Bought = Partial<Force>;

/** A table whose host has started: every Player is drafting. Player pn sits at seat n. */
function drafting(players: number, budget: number | null = null): GameState {
  const g = act(lobby(players, { budget }), ['p0', { type: 'start' }]);
  return { ...g, game: { ...g.game!, seats: g.players.map((p) => p.id), first: 0, turn: 0 } };
}
const buy = (seat: number, force: Bought) =>
  [`p${seat}`, { type: 'draft', force }] as [string, { type: 'draft'; force: Bought }];
const ready = (seat: number, on = true) =>
  [`p${seat}`, { type: 'ready', ready: on }] as [string, { type: 'ready'; ready: boolean }];
const piecesOf = (g: GameState, seat: number) =>
  Object.entries(g.game!.pieces).filter(([, p]) => p.owner === seat);

describe('Starting the Draft', () => {
  it('the host starting the game opens the Draft: seats are drawn and the board is empty', () => {
    const g = act(lobby(3), ['p0', { type: 'start' }]);
    expect(g.phase).toBe('draft');
    expect([...g.game!.seats].sort()).toEqual(['p0', 'p1', 'p2']);
    expect(g.game!.pieces).toEqual({});
    expect(g.game!.draft.ready).toEqual([false, false, false]);
  });

  it.each([
    [2, 30],
    [3, 30],
    [4, 30],
    [5, 18],
    [6, 18],
  ])('at %i Players the default Budget is %i', (players, budget) => {
    expect(drafting(players).game!.draft.budget).toBe(budget);
  });

  it('a Budget set at the table replaces the default', () => {
    expect(drafting(2, 44).game!.draft.budget).toBe(44);
    expect(drafting(6, 12).game!.draft.budget).toBe(12);
  });

  it('nobody can move while the Draft is open', () => {
    const g = drafting(2);
    expect(viewFor(g, 'p0').game!.moves).toEqual([]);
    expect(() => act(g, ['p0', { type: 'move', from: '0,1', to: '0,2' }])).toThrow(/no game/i);
  });
});

describe('Drafting a Force', () => {
  it('a Player buys any mix of pieces within the Budget', () => {
    const g = act(drafting(2), buy(0, { king: 1, queen: 1, rook: 2, pawn: 6 }));
    expect(g.game!.draft.forces[0]).toEqual({
      pawn: 6,
      knight: 0,
      bishop: 0,
      rook: 2,
      queen: 1,
      king: 1,
    });
  });

  it('supply is unlimited within the Budget: the whole of it may go on one piece', () => {
    expect(() => act(drafting(2), buy(0, { rook: 6 }))).not.toThrow();
    expect(() => act(drafting(2), buy(0, { knight: 10 }))).not.toThrow();
  });

  it('a Player cannot exceed the Budget', () => {
    const g = drafting(2);
    expect(() => act(g, buy(0, { queen: 3, bishop: 1, pawn: 1 }))).toThrow(/budget/i);
    expect(() => act(g, buy(0, { queen: 3, bishop: 1 }))).not.toThrow();
    // The refused Force changes nothing.
    const kept = act(g, buy(0, { queen: 1 }));
    expect(() => act(kept, buy(0, { queen: 4 }))).toThrow(/budget/i);
    expect(kept.game!.draft.forces[0]!.queen).toBe(1);
  });

  it('a knight costs 4 on the hexagon board and 3 on the square boards', () => {
    // 30 buys ten knights on a square board, and seven on the hexagon.
    expect(() => act(drafting(4), buy(0, { knight: 10 }))).not.toThrow();
    expect(() => act(drafting(3), buy(0, { knight: 8 }))).toThrow(/budget/i);
    expect(() => act(drafting(3), buy(0, { knight: 7, pawn: 2 }))).not.toThrow();
    expect(() => act(drafting(6), buy(0, { knight: 4, pawn: 3 }))).toThrow(/budget/i);
    expect(() => act(drafting(6), buy(0, { knight: 4, pawn: 2 }))).not.toThrow();
  });

  it.each([
    [2, 16],
    [3, 15],
    [4, 16],
    [5, 9],
    [6, 9],
  ])('at %i Players a Force holds %i pieces at most: the size of the home', (players, cap) => {
    expect(createBoard(players).homeCells(0)).toHaveLength(cap);
    const g = drafting(players, 60);
    expect(() => act(g, buy(0, { pawn: cap + 1 }))).toThrow(/at most/i);
    expect(() => act(g, buy(0, { pawn: cap }))).not.toThrow();
  });

  it('a Force is whole pieces of the six kinds', () => {
    const g = drafting(2);
    expect(() => act(g, buy(0, { pawn: -1 }))).toThrow();
    expect(() => act(g, buy(0, { pawn: 1.5 }))).toThrow();
    expect(() => act(g, buy(0, { dragon: 1 } as never))).toThrow();
    expect(() => act(g, ['p0', { type: 'draft', force: null as never }])).toThrow();
  });

  it('only a seated Player drafts, and only while the Draft is open', () => {
    expect(() => act(drafting(2), ['stranger', { type: 'draft', force: { pawn: 1 } }])).toThrow();
    expect(() => act(lobby(2), buy(0, { pawn: 1 }))).toThrow(/draft/i);
  });
});

describe('Ready', () => {
  it('a Player with an empty Force cannot be Ready', () => {
    expect(() => act(drafting(2), ready(0))).toThrow(/at least one/i);
  });

  it('a Ready Player cannot edit until they un-Ready', () => {
    const g = act(drafting(3), buy(0, { pawn: 3 }), ready(0));
    expect(g.game!.draft.ready).toEqual([true, false, false]);
    expect(() => act(g, buy(0, { pawn: 4 }))).toThrow(/ready/i);
    const again = act(g, ready(0, false), buy(0, { pawn: 4 }), ready(0));
    expect(again.game!.draft.forces[0]!.pawn).toBe(4);
    expect(again.phase).toBe('draft');
  });

  it('a Player can un-Ready and edit until the last Player readies, and not after', () => {
    let g = act(drafting(3), buy(0, { pawn: 3 }), buy(1, { rook: 1 }), buy(2, { king: 1 }));
    g = act(g, ready(0), ready(1), ready(0, false), buy(0, { queen: 2 }), ready(0));
    expect(g.phase).toBe('draft');
    g = act(g, ready(2));
    expect(g.phase).toBe('play');
    expect(() => act(g, ready(0, false))).toThrow(/draft/i);
    expect(() => act(g, buy(0, { pawn: 1 }))).toThrow(/draft/i);
  });
});

describe('What the Draft shows', () => {
  const g = act(drafting(3), buy(0, { queen: 2, pawn: 5 }), buy(1, { rook: 3 }), ready(1));

  it('a Player sees their own Force, the Budget and who is Ready', () => {
    const mine = viewFor(g, 'p0').game!;
    expect(mine.draft.budget).toBe(30);
    expect(mine.draft.ready).toEqual([false, true, false]);
    expect(mine.draft.forces[0]).toMatchObject({ queen: 2, pawn: 5 });
  });

  it('other Players’ Forces are not sent until every Force is revealed', () => {
    const mine = viewFor(g, 'p0').game!;
    expect(mine.draft.forces.slice(1)).toEqual([null, null]);
    expect(viewFor(g, 'p2').game!.draft.forces).toEqual([null, null, expect.anything()]);
    expect(JSON.stringify(viewFor(g, 'p2'))).not.toContain('"queen":2');
    expect(viewFor(g, 'someone watching').game!.draft.forces).toEqual([null, null, null]);
  });

  it('when the last Player readies, every Force is revealed to everyone together', () => {
    const done = act(g, ready(0), buy(2, { king: 1 }), ready(2));
    for (const viewer of ['p0', 'p1', 'p2']) {
      const { forces } = viewFor(done, viewer).game!.draft;
      expect(forces.map((f) => f?.queen)).toEqual([2, 0, 0]);
      expect(forces.map((f) => f?.rook)).toEqual([0, 3, 0]);
    }
  });
});

describe('After the Draft', () => {
  const full = { king: 1, queen: 1, rook: 2, pawn: 6 };

  it('each Force is placed on its own home, pawns in front and the rest behind', () => {
    for (const players of [2, 3, 4, 5, 6]) {
      const board = createBoard(players);
      let g = drafting(players);
      for (let s = 0; s < players; s++) g = act(g, buy(s, { king: 1, rook: 1, pawn: 3 }), ready(s));
      expect(g.phase).toBe('play');
      for (let s = 0; s < players; s++) {
        const mine = piecesOf(g, s);
        expect(mine.map(([, p]) => p.type).sort()).toEqual([
          'king',
          'pawn',
          'pawn',
          'pawn',
          'rook',
        ]);
        for (const [cell, p] of mine) {
          expect(board.cell(cell)).toMatchObject({ home: s, backRow: p.type !== 'pawn' });
        }
      }
    }
  });

  it('pieces that do not fit their row spill onto the other', () => {
    let g = act(drafting(2), buy(0, { pawn: 16 }), buy(1, { knight: 10 }), ready(0), ready(1));
    const board = createBoard(2);
    expect(piecesOf(g, 0)).toHaveLength(16);
    const knights = piecesOf(g, 1).map(([cell]) => board.cell(cell)!.backRow);
    expect(knights.filter(Boolean)).toHaveLength(8);
    expect(knights.filter((back) => !back)).toHaveLength(2);
    // One piece to a cell.
    g = act(
      drafting(6, 60),
      ...[0, 1, 2, 3, 4, 5].flatMap((s) => [buy(s, { pawn: 2, rook: 7 }), ready(s)]),
    );
    expect(Object.keys(g.game!.pieces)).toHaveLength(54);
  });

  it('unspent Budget has no effect', () => {
    const spendthrift = act(drafting(2), buy(0, full), buy(1, full), ready(0), ready(1));
    const frugal = act(drafting(2), buy(0, full), buy(1, { pawn: 1 }), ready(0), ready(1));
    expect(frugal.game!.scores).toEqual([0, 0]);
    expect(frugal.game!.eliminated).toEqual([false, false]);
    expect(piecesOf(frugal, 1)).toHaveLength(1);
    // The other Player's game is exactly what it would have been.
    expect(piecesOf(frugal, 0)).toEqual(piecesOf(spendthrift, 0));
    expect(frugal.game!.round).toBe(1);
  });

  it('play begins with the first Player, in Round 1', () => {
    const g = act(drafting(2), buy(0, full), buy(1, full), ready(1), ready(0));
    expect(g.game).toMatchObject({ turn: 0, round: 1 });
    expect(viewFor(g, 'p0').game!.moves.length).toBeGreaterThan(0);
  });

  it('there is one Draft per game, and a fresh one for the next', () => {
    let g = act(drafting(2, 30), buy(0, { queen: 1 }), buy(1, { pawn: 1 }), ready(0), ready(1));
    // Round 2, so the queen may take the lone pawn and end the game.
    g = { ...g, phase: 'ended' };
    g = act(g, ['p0', { type: 'toLobby' }], ['p0', { type: 'start' }]);
    expect(g.phase).toBe('draft');
    expect(g.game!.draft.forces.every((f) => Object.values(f).every((n) => n === 0))).toBe(true);
    expect(g.game!.draft.ready).toEqual([false, false]);
  });
});
