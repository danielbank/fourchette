import { describe, expect, it } from 'vitest';
import { applyAction, legalMoves, newGame, viewFor, COLOURS, type GameState } from './index.ts';
import { act, moveBy, position, sq, started } from './testing.ts';

function drawn(players: number, seed: number): GameState {
  let g = newGame({}, seed);
  for (let i = 0; i < players; i++) {
    g = act(g, [`p${i}`, { type: 'join', name: `P${i}`, colour: COLOURS[i]! }]);
  }
  return act(g, ['p0', { type: 'start' }]);
}

describe('Seating', () => {
  it('seats and the first Player are drawn at random, and differ between games', () => {
    const games = Array.from({ length: 30 }, (_, seed) => drawn(4, seed + 1).game!);
    expect(new Set(games.map((g) => g.seats.join())).size).toBeGreaterThan(5);
    expect(new Set(games.map((g) => g.first))).toEqual(new Set([0, 1, 2, 3]));
    for (const g of games) {
      expect([...g.seats].sort()).toEqual(['p0', 'p1', 'p2', 'p3']);
      expect(g.turn).toBe(g.first);
    }
  });

  it('the same seed draws the same seats', () => {
    expect(drawn(4, 7).game).toEqual(drawn(4, 7).game);
  });

  it('seats are drawn again for the next game at the same table', () => {
    const orders = new Set<string>();
    let g = newGame({ roundLimit: 1 }, 3);
    for (let i = 0; i < 2; i++) {
      g = act(g, [`p${i}`, { type: 'join', name: `P${i}`, colour: COLOURS[i]! }]);
    }
    for (let n = 0; n < 12; n++) {
      g = act(g, ['p0', { type: 'start' }]);
      orders.add(`${g.game!.seats.join()} first ${g.game!.first}`);
      // One Round of quiet knight moves ends the game.
      for (let turn = 0; turn < 2; turn++) {
        const m = legalMoves(g).find((x) => g.game!.pieces[x.from]?.type === 'knight')!;
        g = act(g, [g.game!.seats[g.game!.turn]!, { type: 'move', from: m.from, to: m.to }]);
      }
      g = act(g, ['p0', { type: 'toLobby' }]);
    }
    expect(orders.size).toBeGreaterThan(1);
  });

  it('four Players each get a chess set on their own side of the 14×14 board', () => {
    const { game } = started(4);
    expect(Object.keys(game!.pieces)).toHaveLength(64);
    expect(game!.pieces[sq(3, 0)]).toMatchObject({ type: 'rook', owner: 0 });
    expect(game!.pieces[sq(7, 0)]).toMatchObject({ type: 'king', owner: 0 });
    expect(game!.pieces[sq(0, 10)]).toMatchObject({ type: 'rook', owner: 1 });
    expect(game!.pieces[sq(1, 6)]).toMatchObject({ type: 'pawn', owner: 1 });
    expect(game!.pieces[sq(10, 13)]).toMatchObject({ type: 'rook', owner: 2 });
    expect(game!.pieces[sq(13, 3)]).toMatchObject({ type: 'rook', owner: 3 });
  });

  it('three, five and six Players cannot start until their board is built', () => {
    let g = newGame();
    for (let i = 0; i < 3; i++) {
      g = act(g, [`p${i}`, { type: 'join', name: `P${i}`, colour: COLOURS[i]! }]);
    }
    expect(() => applyAction(g, 'p0', { type: 'start' })).toThrow(/not built/i);
  });
});

describe('Turn order', () => {
  it('play runs clockwise from the first Player: bottom, left, top, right', () => {
    let g = started(4);
    g = { ...g, game: { ...g.game!, first: 2, turn: 2 } };
    const order: number[] = [];
    for (let i = 0; i < 5; i++) {
      order.push(g.game!.turn);
      const m = legalMoves(g).find((x) => g.game!.pieces[x.from]?.type === 'knight')!;
      g = act(g, moveBy(g.game!.turn, m.from, m.to));
    }
    expect(order).toEqual([2, 3, 0, 1, 2]);
    // Seat 1's Home Side is the left edge, seat 2's the top, seat 3's the right.
    expect(g.game!.pieces[sq(0, 5)]?.owner).toBe(1);
    expect(g.game!.pieces[sq(5, 13)]?.owner).toBe(2);
    expect(g.game!.pieces[sq(13, 5)]?.owner).toBe(3);
  });

  it('the Round counter goes up when play comes back to the first Player', () => {
    let g = started(4);
    g = { ...g, game: { ...g.game!, first: 1, turn: 1 } };
    const rounds: number[] = [];
    for (let i = 0; i < 9; i++) {
      rounds.push(g.game!.round);
      const m = legalMoves(g).find((x) => g.game!.pieces[x.from]?.type === 'knight')!;
      g = act(g, moveBy(g.game!.turn, m.from, m.to));
    }
    expect(rounds).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3]);
  });

  it('a four-player pawn steered at the Player opposite marches straight, whichever side it starts on', () => {
    const g = position(4, { [sq(1, 6)]: ['pawn', 1], [sq(6, 6)]: ['king', 0] }, { turn: 1 });
    // Seat 1 sits on the left; the Player opposite is seat 3.
    expect(
      legalMoves(g)
        .filter((m) => m.target === 3)
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(2, 6), sq(3, 6)]);
    const diag = position(
      4,
      { [sq(12, 6)]: ['pawn', 3], [sq(11, 5)]: ['rook', 0], [sq(11, 7)]: ['rook', 2] },
      { turn: 3, round: 2 },
    );
    expect(
      legalMoves(diag)
        .filter((m) => m.capture && m.target === 1)
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(11, 5), sq(11, 7)]);
  });
});

describe('Elimination', () => {
  // Seat 0 can take seat 1's last piece; seats 2 and 3 have a king each to shuffle.
  const pieces = {
    [sq(6, 5)]: ['rook', 0],
    [sq(6, 8)]: ['pawn', 1],
    [sq(5, 13)]: ['king', 2],
    [sq(13, 5)]: ['king', 3],
  } as const;

  it('a Player with no pieces left is Eliminated and keeps their score', () => {
    let g = position(4, { ...pieces }, { round: 2, scores: [0, 7, 0, 0] });
    g = act(g, moveBy(0, sq(6, 5), sq(6, 8)));
    expect(g.game?.eliminated).toEqual([false, true, false, false]);
    expect(g.game?.scores).toEqual([1, 7, 0, 0]);
  });

  it('an Eliminated Player is skipped', () => {
    let g = position(4, { ...pieces }, { round: 2 });
    g = act(g, moveBy(0, sq(6, 5), sq(6, 8)));
    expect(g.game?.turn).toBe(2);
    expect(() => act(g, moveBy(1, sq(6, 8), sq(6, 7)))).toThrow(/not your turn/i);
    g = act(g, moveBy(2, sq(5, 13), sq(5, 12)), moveBy(3, sq(13, 5), sq(12, 5)));
    expect(g.game?.turn).toBe(0);
  });

  it('an Eliminated Player still sees the board and the scores', () => {
    let g = position(4, { ...pieces }, { round: 2, scores: [0, 7, 0, 0] });
    g = act(g, moveBy(0, sq(6, 5), sq(6, 8)));
    const view = viewFor(g, 'p1').game;
    expect(view?.yourSeat).toBe(1);
    expect(Object.keys(view?.pieces ?? {})).toHaveLength(3);
    expect(view?.scores).toEqual([1, 7, 0, 0]);
    expect(view?.moves).toEqual([]);
  });

  it('the Round counter advances once per pass however many Players remain', () => {
    let g = position(4, { ...pieces }, { round: 2 });
    g = act(g, moveBy(0, sq(6, 5), sq(6, 8)));
    const rounds: number[] = [];
    const shuffle: [number, string, string][] = [
      [2, sq(5, 13), sq(5, 12)],
      [3, sq(13, 5), sq(12, 5)],
      [0, sq(6, 8), sq(6, 7)],
      [2, sq(5, 12), sq(5, 13)],
      [3, sq(12, 5), sq(13, 5)],
      [0, sq(6, 7), sq(6, 8)],
    ];
    for (const [seat, from, to] of shuffle) {
      g = act(g, moveBy(seat, from, to));
      rounds.push(g.game!.round);
    }
    expect(rounds).toEqual([2, 3, 3, 3, 4, 4]);
  });

  it('a Round still ends where the first Player sat, after they are Eliminated', () => {
    // Seat 1 moved first in every Round; once out, the Round turns over as play passes their seat.
    let g = position(4, { ...pieces }, { round: 2, first: 1, turn: 0 });
    g = act(g, moveBy(0, sq(6, 5), sq(6, 8)));
    expect(g.game).toMatchObject({ round: 3, turn: 2 });
    g = act(g, moveBy(2, sq(5, 13), sq(5, 12)), moveBy(3, sq(13, 5), sq(12, 5)));
    expect(g.game).toMatchObject({ round: 3, turn: 0 });
    g = act(g, moveBy(0, sq(6, 8), sq(6, 7)));
    expect(g.game).toMatchObject({ round: 4, turn: 2 });
  });

  it('the game ends at the Round limit with Eliminated Players in the ranking', () => {
    let g = position(4, { ...pieces }, { round: 2, scores: [0, 7, 0, 0] }, { roundLimit: 2 });
    g = act(
      g,
      moveBy(0, sq(6, 5), sq(6, 8)),
      moveBy(2, sq(5, 13), sq(5, 12)),
      moveBy(3, sq(13, 5), sq(12, 5)),
    );
    expect(g.phase).toBe('ended');
    // Eliminated with the most points: still the winner of a scoring mode.
    expect(g.game?.ranking?.[0]).toEqual({ seat: 1, score: 7, rank: 1 });
    expect(g.game?.ranking?.map((s) => s.rank)).toEqual([1, 2, 3, 3]);
  });

  it('with one Player left the game ends at once on the scores as they stand', () => {
    let g = position(
      2,
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 2, scores: [0, 12] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.phase).toBe('ended');
    expect(g.game?.round).toBe(2);
    expect(g.game?.ranking).toEqual([
      { seat: 1, score: 12, rank: 1 },
      { seat: 0, score: 9, rank: 2 },
    ]);
  });

  it('with four Players the game goes on until one is left', () => {
    let g = position(
      4,
      {
        [sq(6, 5)]: ['rook', 0],
        [sq(6, 8)]: ['pawn', 1],
        [sq(9, 8)]: { type: 'pawn', owner: 2, target: 0 },
      },
      { round: 2, eliminated: [false, false, false, true] },
    );
    g = act(g, moveBy(0, sq(6, 5), sq(6, 8)));
    expect(g.phase).toBe('play');
    expect(g.game?.turn).toBe(2);
    g = act(g, moveBy(2, sq(9, 8), sq(9, 7)), moveBy(0, sq(6, 8), sq(9, 8)));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(2, sq(9, 7), sq(9, 6)), moveBy(0, sq(9, 8), sq(9, 6)));
    expect(g.phase).toBe('ended');
  });
});
