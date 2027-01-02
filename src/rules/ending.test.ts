import { afterEach, describe, expect, it } from 'vitest';
import { MODES, viewFor, type GameState, type Mode } from './index.ts';
import { act, moveBy, position, sq } from './testing.ts';

const kings = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1] } as const;
/** Two kings shuffle for one whole Round. */
const quietRound = (g: GameState): GameState => {
  const at = (seat: number) =>
    Object.keys(g.game!.pieces).find((c) => g.game!.pieces[c]?.owner === seat)!;
  for (const seat of [0, 1]) {
    const from = at(seat);
    const [col, row] = from.split(',').map(Number) as [number, number];
    g = act(
      g,
      moveBy(seat, from, sq(col, row === 0 || row === 7 ? (row === 0 ? 1 : 6) : row < 4 ? 0 : 7)),
    );
  }
  return g;
};

describe('Stalemate', () => {
  it('a Player with pieces but no legal move ends the game at once as a draw for everyone', () => {
    // Seat 1's one pawn is steered at seat 0 and a rook is about to stand in its way.
    let g = position(
      2,
      {
        [sq(0, 0)]: ['rook', 0],
        [sq(4, 0)]: ['king', 0],
        [sq(0, 5)]: { type: 'pawn', owner: 1, target: 0 },
      },
      { round: 4, scores: [9, 0] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 4)));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toEqual({ reason: 'stalemate', winners: [], stuck: 1 });
    // Whatever the scores: nobody is ranked above anybody.
    expect(g.game!.ranking!.map((s) => s.rank)).toEqual([1, 1]);
    expect(g.game!.ranking!.map((s) => s.score).sort()).toEqual([0, 9]);
    expect(g.game!.round).toBe(4);
  });

  it('a Player with any legal move is not stuck, however poor it is', () => {
    let g = position(
      2,
      {
        [sq(0, 0)]: ['rook', 0],
        [sq(0, 5)]: { type: 'pawn', owner: 1, target: 0 },
        [sq(7, 7)]: ['king', 1],
      },
      { round: 4 },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 4)));
    expect(g.phase).toBe('play');
    expect(g.game!.turn).toBe(1);
  });

  it('in the first Round a capture is no legal move, so a Player who can only capture is stuck', () => {
    let g = position(2, {
      [sq(0, 0)]: ['rook', 0],
      [sq(4, 0)]: ['king', 0],
      [sq(1, 5)]: { type: 'pawn', owner: 1, target: 0 },
      [sq(1, 4)]: ['pawn', 0],
    });
    // The rook comes beside the pawn's way: the pawn could take it, were this not Round 1.
    g = act(g, moveBy(0, sq(0, 0), sq(0, 4)));
    expect(g.game!.result).toMatchObject({ reason: 'stalemate', stuck: 1 });
  });

  it('an Eliminated Player is skipped, not stuck', () => {
    let g = position(
      3,
      { '0,0': ['king', 0], '0,-5': ['king', 2] },
      { round: 2, eliminated: [false, true, false] },
    );
    g = act(g, moveBy(0, '0,0', '0,1'));
    expect(g.phase).toBe('play');
    expect(g.game!.turn).toBe(2);
  });
});

describe('Sudden Death', () => {
  const tied = () => position(2, { ...kings }, { round: 3, scores: [4, 4] }, { roundLimit: 3 });

  it('a tie for first at the Round limit plays on, one extra Round at a time', () => {
    const g = quietRound(tied());
    expect(g.phase).toBe('play');
    expect(g.game).toMatchObject({ round: 4, suddenDeath: 1, turn: 0, result: null });
  });

  it('ends with the first extra Round in which one Player leads alone', () => {
    let g = position(
      2,
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['pawn', 1], [sq(7, 7)]: ['king', 1] },
      { round: 3, scores: [4, 4] },
      { roundLimit: 3 },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(1, 0)), moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.game!.suddenDeath).toBe(1);
    // The lead is taken mid-Round; the Round is still played out.
    g = act(g, moveBy(0, sq(1, 0), sq(0, 0)), moveBy(1, sq(7, 6), sq(7, 7)));
    expect(g.game!.suddenDeath).toBe(2);
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toEqual({ reason: 'suddenDeath', winners: [0] });
    expect(g.game!.ranking!.map((s) => [s.seat, s.rank])).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });

  it('after five extra Rounds the tied Players share the win', () => {
    let g = tied();
    for (let extra = 0; extra <= 5; extra++) {
      expect(g.phase).toBe('play');
      g = quietRound(g);
    }
    expect(g.phase).toBe('ended');
    expect(g.game).toMatchObject({ round: 8, suddenDeath: 5 });
    expect(g.game!.result).toEqual({ reason: 'suddenDeath', winners: [0, 1] });
    expect(g.game!.ranking!.map((s) => s.rank)).toEqual([1, 1]);
  });

  it('a tie lower down the table does not cause it', () => {
    let g = position(
      3,
      { '0,0': ['king', 0], '3,0': ['king', 1], '0,-5': ['king', 2] },
      { turn: 2, scores: [5, 2, 2] },
      { roundLimit: 1 },
    );
    g = act(g, moveBy(2, '0,-5', '0,-4'));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toEqual({ reason: 'roundLimit', winners: [0] });
    expect(g.game!.ranking!.map((s) => s.rank)).toEqual([1, 2, 2]);
  });

  it('every surviving Player moves in an extra Round, and any of them may take the lead', () => {
    let g = position(
      3,
      {
        '0,0': ['king', 0],
        '3,0': ['king', 1],
        '0,-5': ['rook', 2],
        '0,-2': ['queen', 0],
      },
      { turn: 2, round: 2, scores: [6, 6, 0] },
      { roundLimit: 2 },
    );
    g = act(g, moveBy(2, '0,-5', '1,-5'));
    expect(g.game).toMatchObject({ suddenDeath: 1, turn: 0 });
    g = act(g, moveBy(0, '0,0', '0,1'), moveBy(1, '3,0', '3,1'));
    expect(g.game).toMatchObject({ suddenDeath: 1, turn: 2 });
    g = act(g, moveBy(2, '1,-5', '0,-5'), moveBy(0, '0,1', '0,0'), moveBy(1, '3,1', '3,0'));
    expect(g.game!.suddenDeath).toBe(2);
    // The trailing Player takes a queen and, at the end of the Round, leads alone.
    g = act(g, moveBy(2, '0,-5', '0,-2'));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toEqual({ reason: 'suddenDeath', winners: [2] });
  });
});

describe('One Player left', () => {
  it('ends the game on the scores, which an Eliminated Player may still top', () => {
    let g = position(
      2,
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 2, scores: [0, 12] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game!.result).toEqual({ reason: 'lastPlayer', winners: [1] });
    expect(g.game!.eliminated).toEqual([false, true]);
  });

  it('level scores are a shared win: there is nobody left to play Sudden Death against', () => {
    let g = position(
      2,
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 2, scores: [0, 9] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game!.result).toEqual({ reason: 'lastPlayer', winners: [0, 1] });
  });
});

describe('What a Mode decides', () => {
  const register = (mode: Mode) => Object.assign(MODES, { stub: mode });
  afterEach(() => {
    delete (MODES as Record<string, Mode>).stub;
  });
  const stub = { mode: 'stub' as never };

  it('a Mode can declare an immediate winner, whatever the scores', () => {
    // First to reach the far row wins.
    register({
      name: 'Stub',
      winners: ({ game }) =>
        Object.entries(game.pieces).some(([cell, p]) => p.owner === 0 && cell.endsWith(',6'))
          ? { winners: [0], why: 'Reached the far row.' }
          : null,
    });
    let g = position(
      3,
      { '0,4': ['rook', 0], '3,0': ['king', 1], '0,-5': ['king', 2] },
      { round: 2, scores: [0, 8, 3] },
      stub,
    );
    g = act(g, moveBy(0, '0,4', '-1,4'));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(1, '3,0', '3,1'), moveBy(2, '0,-5', '0,-4'), moveBy(0, '-1,4', '-1,6'));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toEqual({ reason: 'mode', winners: [0], why: 'Reached the far row.' });
    // The winner first, then the rest by score.
    expect(g.game!.ranking).toEqual([
      { seat: 0, score: 0, rank: 1 },
      { seat: 1, score: 8, rank: 2 },
      { seat: 2, score: 3, rank: 3 },
    ]);
  });

  it('a Mode defines what a sole survivor is credited for the Rounds not played', () => {
    register({ name: 'Stub', survivorCredit: ({ roundsLeft }) => 2 * roundsLeft });
    const left = (scores: number[]) => {
      const g = position(
        2,
        { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
        { round: 20, scores },
        stub,
      );
      return act(g, moveBy(0, sq(0, 0), sq(0, 5))).game!;
    };
    // Five Rounds were left of 25: ten points, and no score for the capture in this Mode.
    expect(left([0, 7]).scores).toEqual([10, 7]);
    expect(left([0, 7]).result).toEqual({ reason: 'lastPlayer', winners: [0] });
    expect(left([0, 30]).result).toEqual({ reason: 'lastPlayer', winners: [1] });
  });

  it('a Mode can break a tie for first itself, in place of Sudden Death', () => {
    register({
      name: 'Stub',
      breakTie: ({ tied }) => ({ winners: [Math.max(...tied)], why: 'The higher seat.' }),
    });
    let g = position(2, { ...kings }, { turn: 1, scores: [4, 4] }, { roundLimit: 1, ...stub });
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toEqual({ reason: 'mode', winners: [1], why: 'The higher seat.' });
    expect(g.game!.ranking!.map((s) => [s.seat, s.rank])).toEqual([
      [1, 1],
      [0, 2],
    ]);
  });

  it('a Mode that leaves a tie alone gets Sudden Death', () => {
    register({ name: 'Stub', breakTie: () => null });
    let g = position(2, { ...kings }, { turn: 1, scores: [4, 4] }, { roundLimit: 1, ...stub });
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.game).toMatchObject({ suddenDeath: 1 });
    expect(g.phase).toBe('play');
  });
});

describe('The end of the game', () => {
  it('everyone is shown the result, the full ranking and every pawn’s Target', () => {
    let g = position(
      3,
      {
        '0,0': ['king', 0],
        '2,2': { type: 'pawn', owner: 0, target: 2 },
        '0,-5': ['king', 2],
        '1,-3': { type: 'pawn', owner: 2, target: 0, zig: 1 },
      },
      { turn: 2, scores: [5, 7, 2], eliminated: [false, true, false] },
      { roundLimit: 1 },
    );
    expect(viewFor(g, 'p0').game!.pieces['1,-3']).not.toHaveProperty('target');
    g = act(g, moveBy(2, '0,-5', '0,-4'));
    expect(g.phase).toBe('ended');
    for (const viewer of ['p0', 'p1', 'p2', 'watching']) {
      const game = viewFor(g, viewer).game!;
      expect(game.result).toEqual({ reason: 'roundLimit', winners: [1] });
      // The Eliminated Player is ranked with the rest, and here is first.
      expect(game.ranking).toEqual([
        { seat: 1, score: 7, rank: 1 },
        { seat: 0, score: 5, rank: 2 },
        { seat: 2, score: 2, rank: 3 },
      ]);
      expect(game.pieces['2,2']).toMatchObject({ target: 2 });
      expect(game.pieces['1,-3']).toMatchObject({ target: 0, zig: 1 });
    }
  });
});
