import { describe, expect, it } from 'vitest';
import {
  kingMaximum,
  legalMoves,
  viewFor,
  type Game,
  type GameState,
  type Settings,
} from './index.ts';
import { act, lobby, moveBy, position, sq, type Placed } from './testing.ts';

const classic = (pieces: Placed, game: Partial<Game> = {}, settings: Partial<Settings> = {}) =>
  position(2, pieces, { round: 2, ...game }, { mode: 'classicChess', ...settings });
const four = (pieces: Placed, game: Partial<Game> = {}) =>
  position(4, pieces, { round: 2, ...game }, { mode: 'classicChess' });
const illegal = 'That move is not legal';
const movesOf = (g: GameState, from: string) =>
  legalMoves(g)
    .filter((m) => m.from === from)
    .map((m) => m.to)
    .sort();

describe('Check in Classic Chess', () => {
  it('a move that uncovers an attack on your last king is refused', () => {
    const g = classic({
      [sq(4, 0)]: ['king', 0],
      [sq(4, 1)]: ['rook', 0],
      [sq(4, 7)]: ['rook', 1],
      [sq(0, 7)]: ['king', 1],
    });
    expect(() => act(g, moveBy(0, sq(4, 1), sq(0, 1)))).toThrow(illegal);
    // The pinned rook may still move along the line, or take the attacker.
    expect(movesOf(g, sq(4, 1))).toEqual([2, 3, 4, 5, 6, 7].map((row) => sq(4, row)));
  });

  it('a king may not step into an attack', () => {
    const g = classic({
      [sq(0, 0)]: ['king', 0],
      [sq(1, 7)]: ['rook', 1],
      [sq(7, 7)]: ['king', 1],
    });
    expect(movesOf(g, sq(0, 0))).toEqual([sq(0, 1)]);
    expect(() => act(g, moveBy(0, sq(0, 0), sq(1, 0)))).toThrow(illegal);
  });

  it('a Player in check must answer it: move away, block, or take the attacker', () => {
    const g = classic({
      [sq(0, 0)]: ['king', 0],
      [sq(3, 3)]: ['rook', 0],
      [sq(7, 7)]: ['bishop', 0],
      [sq(5, 2)]: ['knight', 0],
      [sq(0, 7)]: ['rook', 1],
      [sq(6, 5)]: ['king', 1],
    });
    expect(viewFor(g, 'p1').game!.inCheck).toEqual([true, false]);
    expect(movesOf(g, sq(0, 0))).toEqual([sq(1, 0), sq(1, 1)]);
    expect(movesOf(g, sq(3, 3))).toEqual([sq(0, 3)]);
    expect(movesOf(g, sq(7, 7))).toEqual([]);
    expect(movesOf(g, sq(5, 2))).toEqual([]);
    expect(() => act(g, moveBy(0, sq(5, 2), sq(6, 4)))).toThrow(illegal);
    // Taking the attacker answers it too.
    const taking = classic({
      [sq(0, 0)]: ['king', 0],
      [sq(7, 7)]: ['rook', 0],
      [sq(0, 7)]: ['rook', 1],
      [sq(6, 5)]: ['king', 1],
    });
    expect(movesOf(taking, sq(7, 7))).toEqual([sq(0, 7)]);
  });

  it('the attack may come from any Player', () => {
    const g = four({
      [sq(3, 0)]: ['king', 0],
      [sq(5, 5)]: ['knight', 0],
      [sq(8, 0)]: ['rook', 3],
      [sq(0, 5)]: ['king', 1],
      [sq(5, 13)]: ['king', 2],
      [sq(13, 5)]: ['king', 3],
    });
    expect(viewFor(g, 'p0').game!.inCheck).toEqual([true, false, false, false]);
    expect(movesOf(g, sq(5, 5))).toEqual([]);
    expect(movesOf(g, sq(3, 0))).toEqual([sq(3, 1), sq(4, 1)]);
  });

  it('a pawn attacks the cells its Facing gives it, whatever its Target', () => {
    const g = classic({
      [sq(3, 3)]: ['king', 0],
      [sq(4, 4)]: { type: 'pawn', owner: 1, target: 0 },
      [sq(7, 7)]: ['king', 1],
    });
    expect(viewFor(g, 'p0').game!.inCheck).toEqual([true, false]);
    expect(movesOf(g, sq(3, 3))).not.toContain(sq(5, 3));
    // Straight ahead of a pawn is not attacked, and the king may take the pawn.
    expect(movesOf(g, sq(3, 3))).toContain(sq(4, 3));
    expect(movesOf(g, sq(3, 3))).toContain(sq(4, 4));
  });

  it('other Modes have no check', () => {
    const g = position(
      2,
      { [sq(0, 0)]: ['king', 0], [sq(1, 7)]: ['rook', 1], [sq(7, 7)]: ['king', 1] },
      { round: 2 },
      { mode: 'reverseCaptureTheFlag' },
    );
    expect(movesOf(g, sq(0, 0))).toContain(sq(1, 0));
    expect(viewFor(g, 'p0').game!.inCheck).toBeNull();
  });
});

/**
 * Four Players. Seat 1's rook goes to the right-hand file and mates seat 3's king in its corner;
 * seat 3's knight stands between seat 2's rook and seat 0's king.
 */
const corner: Placed = {
  [sq(3, 0)]: ['king', 0],
  [sq(0, 3)]: ['king', 1],
  [sq(12, 10)]: ['rook', 1],
  [sq(5, 8)]: ['rook', 1],
  [sq(3, 13)]: ['king', 2],
  [sq(11, 5)]: ['knight', 2],
  [sq(10, 0)]: ['rook', 2],
  [sq(13, 3)]: ['king', 3],
  [sq(7, 0)]: ['knight', 3],
};
const cornered = () =>
  act(four(corner), moveBy(0, sq(3, 0), sq(4, 0)), moveBy(1, sq(5, 8), sq(13, 8)));

describe('Mate in Classic Chess', () => {
  it('a Player is mated only when their own turn starts', () => {
    let g = cornered();
    // Seat 3 has no way out, and is still in the game while seat 2 moves.
    expect(g.game!.eliminated).toEqual([false, false, false, false]);
    expect(viewFor(g, 'p3').game!.inCheck).toEqual([false, false, false, true]);
    g = act(g, moveBy(2, sq(3, 13), sq(4, 13)));
    expect(g.game!.eliminated).toEqual([false, false, false, true]);
  });

  it("a mated Player's pieces leave the board, and play passes straight on", () => {
    const g = act(cornered(), moveBy(2, sq(3, 13), sq(4, 13)));
    expect(Object.values(g.game!.pieces).some((p) => p.owner === 3)).toBe(false);
    expect(g.phase).toBe('play');
    expect(g.game!.turn).toBe(0);
    expect(g.game!.scores).toEqual([0, 0, 0, 0]);
  });

  it('an attack uncovered by the removal is live at once', () => {
    const g = act(cornered(), moveBy(2, sq(3, 13), sq(4, 13)));
    // Seat 3's knight is gone from between seat 2's rook and seat 0's king.
    expect(viewFor(g, 'p0').game!.inCheck).toEqual([true, false, false, false]);
    expect(movesOf(g, sq(4, 0))).toEqual([sq(3, 1), sq(4, 1), sq(5, 1)]);
  });

  it('a rescue before the turn starts saves them', () => {
    // Seat 2's knight blocks the file.
    const g = act(cornered(), moveBy(2, sq(11, 5), sq(13, 6)));
    expect(g.game!.eliminated).toEqual([false, false, false, false]);
    expect(g.game!.turn).toBe(3);
    expect(viewFor(g, 'p3').game!.inCheck).toEqual([false, false, false, false]);
    expect(movesOf(g, sq(13, 3))).toEqual([sq(13, 4)]);
  });

  it('with two Players, mate wins the game', () => {
    let g = classic({
      [sq(0, 0)]: ['king', 0],
      [sq(3, 3)]: ['knight', 0],
      [sq(7, 1)]: ['rook', 1],
      [sq(6, 7)]: ['rook', 1],
      [sq(7, 7)]: ['king', 1],
    });
    g = act(g, moveBy(0, sq(3, 3), sq(4, 5)), moveBy(1, sq(6, 7), sq(6, 0)));
    expect(g.phase).toBe('ended');
    expect(g.game!.eliminated).toEqual([true, false]);
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [1] });
    expect(g.game!.ranking!.map((s) => [s.seat, s.rank])).toEqual([
      [1, 1],
      [0, 2],
    ]);
  });

  it('a Player with no legal move who is not in check is a Stalemate: a draw for the table', () => {
    let g = classic(
      {
        [sq(0, 0)]: ['king', 0],
        [sq(1, 7)]: ['rook', 1],
        [sq(7, 1)]: ['rook', 1],
        [sq(6, 6)]: ['king', 1],
      },
      { turn: 1 },
    );
    g = act(g, moveBy(1, sq(6, 6), sq(6, 5)));
    expect(g.game!.result).toEqual({ reason: 'stalemate', winners: [], stuck: 0 });
  });
});

describe('Capturing a last king', () => {
  /** Seat 0's knight stands between seat 1's rook and seat 2's king. */
  const screened: Placed = {
    [sq(3, 0)]: ['king', 0],
    [sq(5, 6)]: ['knight', 0],
    [sq(0, 3)]: ['king', 1],
    [sq(0, 6)]: ['rook', 1],
    [sq(10, 6)]: ['king', 2],
    [sq(8, 10)]: ['rook', 2],
    [sq(13, 4)]: ['king', 3],
  };

  it('an attacker whose turn comes first may capture it, eliminating its owner', () => {
    let g = act(four(screened), moveBy(0, sq(5, 6), sq(6, 8)));
    expect(viewFor(g, 'p2').game!.inCheck).toEqual([false, false, true, false]);
    g = act(g, moveBy(1, sq(0, 6), sq(10, 6)));
    expect(g.game!.eliminated).toEqual([false, false, true, false]);
    // Their other pieces leave the board as a mated Player's do.
    expect(g.game!.pieces[sq(8, 10)]).toBeUndefined();
    expect(g.game!.turn).toBe(3);
    expect(g.game!.scores).toEqual([0, 0, 0, 0]);
  });

  it('the last survivor wins, and the rest stand in reverse order of elimination', () => {
    let g = four(
      { [sq(3, 0)]: ['king', 0], [sq(0, 6)]: ['rook', 0], [sq(10, 6)]: ['king', 1] },
      { eliminated: [false, false, true, true], outOrder: [2, 3] },
    );
    g = act(g, moveBy(0, sq(0, 6), sq(10, 6)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.ranking!.map((s) => [s.seat, s.rank])).toEqual([
      [0, 1],
      [1, 2],
      [3, 3],
      [2, 4],
    ]);
  });
});

describe('Spare kings', () => {
  const spare: Placed = {
    [sq(0, 0)]: ['king', 0],
    [sq(3, 0)]: ['king', 0],
    [sq(5, 2)]: ['knight', 0],
    [sq(0, 7)]: ['rook', 1],
    [sq(7, 7)]: ['king', 1],
  };

  it('a Player with two kings is never in check, and may leave them attacked', () => {
    const g = classic(spare);
    expect(viewFor(g, 'p0').game!.inCheck).toEqual([false, false]);
    expect(act(g, moveBy(0, sq(5, 2), sq(6, 4))).phase).toBe('play');
    // And may move one into attack.
    expect(movesOf(g, sq(3, 0))).toContain(sq(4, 0));
    expect(movesOf(classic({ ...spare, [sq(2, 7)]: ['rook', 1] }), sq(3, 0))).toContain(sq(2, 0));
  });

  it('reduced to one, that king is a last king at once', () => {
    let g = act(classic(spare), moveBy(0, sq(5, 2), sq(6, 4)), moveBy(1, sq(0, 7), sq(0, 0)));
    expect(g.game!.eliminated).toEqual([false, false]);
    // The rook now on the Back Row attacks the king that is left.
    expect(viewFor(g, 'p0').game!.inCheck).toEqual([true, false]);
    expect(() => act(g, moveBy(0, sq(6, 4), sq(7, 6)))).toThrow(illegal);
    g = act(g, moveBy(0, sq(3, 0), sq(3, 1)));
    expect(g.phase).toBe('play');
  });

  it('with king promotion on, promoting to a king answers a check', () => {
    const g = classic(
      {
        [sq(0, 0)]: ['king', 0],
        [sq(5, 6)]: { type: 'pawn', owner: 0, target: 1 },
        [sq(0, 7)]: ['rook', 1],
        [sq(7, 5)]: ['king', 1],
      },
      {},
      { kingPromotion: true },
    );
    const promotions = legalMoves(g).filter((m) => m.from === sq(5, 6));
    expect(promotions.map((m) => m.promote)).toEqual(['king']);
  });
});

describe('How Classic Chess ends', () => {
  it('when only kings are left, the Players still in share the win', () => {
    let g = classic({
      [sq(0, 0)]: ['king', 0],
      [sq(1, 1)]: ['knight', 1],
      [sq(7, 7)]: ['king', 1],
    });
    g = act(g, moveBy(0, sq(0, 0), sq(1, 1)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0, 1] });
    expect(g.game!.result!.why).toMatch(/kings/);
  });

  it('has no Round limit unless the table sets one', () => {
    expect(lobby(2, { mode: 'classicChess' }).settings.roundLimit).toBeNull();
    let g = classic(
      {
        [sq(0, 0)]: ['king', 0],
        [sq(3, 3)]: ['rook', 0],
        [sq(7, 7)]: ['king', 1],
        [sq(5, 5)]: ['knight', 1],
      },
      { round: 60 },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 1)), moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.phase).toBe('play');
    expect(g.game!.round).toBe(61);
  });

  const unequal: Placed = {
    [sq(0, 0)]: ['king', 0],
    [sq(3, 3)]: ['rook', 0],
    [sq(7, 7)]: ['king', 1],
    [sq(5, 6)]: ['knight', 1],
  };

  it('at a Round limit the table set, the most material left wins', () => {
    let g = classic(unequal, { round: 3 }, { roundLimit: 3 });
    g = act(g, moveBy(0, sq(0, 0), sq(0, 1)), moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.result!.why).toMatch(/cost/);
  });

  it('level material at the Round limit goes to Sudden Death', () => {
    let g = classic({ ...unequal, [sq(5, 6)]: ['rook', 1] }, { round: 3 }, { roundLimit: 3 });
    g = act(g, moveBy(0, sq(0, 0), sq(0, 1)), moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.phase).toBe('play');
    expect(g.game!.suddenDeath).toBe(1);
  });
});

describe('The Classic Chess Draft', () => {
  const drafting = (settings: Partial<Settings> = {}) =>
    act(lobby(2, { mode: 'classicChess', ...settings }), ['p0', { type: 'start' }]);
  const buy = (force: object) => ['p0', { type: 'draft', force }] as never;

  it('takes exactly one king', () => {
    const g = drafting();
    expect(() => act(g, buy({ king: 2 }))).toThrow('A Force holds 1 king at most');
    expect(() => act(act(g, buy({ pawn: 2 })), ['p0', { type: 'ready', ready: true }])).toThrow(
      'Draft at least 1 king before you are Ready',
    );
    expect(kingMaximum(g.settings)).toBe(1);
    expect(kingMaximum(lobby(2).settings)).toBeNull();
  });

  it('cannot start with the king minimum at none', () => {
    const g = lobby(2, { mode: 'classicChess', kingMinimum: 0 });
    expect(viewFor(g, 'p0').startBlocked).toMatch(/king/);
  });
});
