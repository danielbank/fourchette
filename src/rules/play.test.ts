import { describe, expect, it } from 'vitest';
import { applyAction, legalMoves, viewFor } from './index.ts';
import { act, lobby, moveBy, position, sq, started } from './testing.ts';

describe('Starting a game', () => {
  it('only the host starts it', () => {
    expect(() => applyAction(lobby(2), 'p1', { type: 'start' })).toThrow(/host/i);
    expect(started(2).phase).toBe('play');
  });

  it('needs two Players, and says so', () => {
    expect(viewFor(lobby(1), 'p0').startBlocked).toMatch(/two players/i);
    expect(() => applyAction(lobby(1), 'p0', { type: 'start' })).toThrow(/two players/i);
    expect(viewFor(lobby(2), 'p0').startBlocked).toBeNull();
  });

  it('gives each Player a chess set on their Home Side', () => {
    const { game } = started(2);
    const types = (cells: string[]) => cells.map((c) => game?.pieces[c]?.type);
    const row = (r: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((c) => sq(c, r));
    const chess = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    expect(types(row(0))).toEqual(chess);
    expect(types(row(1))).toEqual(Array(8).fill('pawn'));
    expect(types(row(6))).toEqual(Array(8).fill('pawn'));
    // The far side is the same set turned round, not mirrored.
    expect(types(row(7))).toEqual([...chess].reverse());
    expect(Object.values(game!.pieces).filter((p) => p.owner === 1)).toHaveLength(16);
  });

  it('nobody joins a game in progress', () => {
    expect(() =>
      applyAction(started(2), 'late', { type: 'join', name: 'Late', colour: 'teal' }),
    ).toThrow(/started/i);
  });
});

describe('Taking turns', () => {
  it('Players alternate, one move per turn', () => {
    let g = started(2);
    expect(g.game?.turn).toBe(0);
    g = act(g, moveBy(0, sq(4, 1), sq(4, 3)));
    expect(g.game?.turn).toBe(1);
    expect(g.game?.pieces[sq(4, 3)]).toMatchObject({ type: 'pawn', owner: 0 });
    expect(g.game?.pieces[sq(4, 1)]).toBeUndefined();
    expect(g.game?.lastMove).toEqual({ from: sq(4, 1), to: sq(4, 3) });
  });

  it('a move out of turn is refused', () => {
    expect(() => act(started(2), moveBy(1, sq(4, 6), sq(4, 4)))).toThrow(/not your turn/i);
  });

  it('an illegal move is refused', () => {
    expect(() => act(started(2), moveBy(0, sq(0, 0), sq(0, 4)))).toThrow(/not legal/i);
    expect(() => act(started(2), moveBy(0, sq(4, 6), sq(4, 5)))).toThrow(/not legal/i);
  });

  it('a Round is one pass: the counter goes up when play returns to the first Player', () => {
    let g = started(2);
    expect(g.game?.round).toBe(1);
    g = act(g, moveBy(0, sq(4, 1), sq(4, 3)));
    expect(g.game?.round).toBe(1);
    g = act(g, moveBy(1, sq(4, 6), sq(4, 4)));
    expect(g.game?.round).toBe(2);
  });

  it('only the Player to move is sent legal moves', () => {
    const g = started(2);
    expect(viewFor(g, 'p0').game?.moves).toHaveLength(20);
    expect(viewFor(g, 'p1').game?.moves).toEqual([]);
    expect(viewFor(g, 'watcher').game?.yourSeat).toBeNull();
  });
});

describe('Pawns on the two-player board', () => {
  it('a pawn steps one or two cells up its file on its first move, then one', () => {
    let g = position(2, { [sq(3, 1)]: ['pawn', 0], [sq(7, 7)]: ['king', 1] });
    expect(
      legalMoves(g)
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(3, 2), sq(3, 3)]);
    g = act(g, moveBy(0, sq(3, 1), sq(3, 2)), moveBy(1, sq(7, 7), sq(7, 6)));
    expect(legalMoves(g).map((m) => m.to)).toEqual([sq(3, 3)]);
  });

  it('the second Player’s pawns go the other way', () => {
    const g = position(2, { [sq(3, 6)]: ['pawn', 1], [sq(0, 0)]: ['king', 0] }, { turn: 1 });
    expect(
      legalMoves(g)
        .map((m) => m.to)
        .sort(),
    ).toEqual([sq(3, 4), sq(3, 5)]);
  });

  it('a pawn is blocked by a piece in front, and cannot jump on a double step', () => {
    const blocked = position(
      2,
      { [sq(3, 1)]: ['pawn', 0], [sq(3, 2)]: ['knight', 1] },
      { round: 2 },
    );
    expect(legalMoves(blocked)).toEqual([]);
    const half = position(2, { [sq(3, 1)]: ['pawn', 0], [sq(3, 3)]: ['knight', 1] }, { round: 2 });
    expect(legalMoves(half).map((m) => m.to)).toEqual([sq(3, 2)]);
  });

  it('a pawn captures on its two forward diagonals, and only there', () => {
    const g = position(
      2,
      {
        [sq(3, 3)]: ['pawn', 0],
        [sq(2, 4)]: ['knight', 1],
        [sq(4, 4)]: ['rook', 1],
        [sq(3, 4)]: ['bishop', 1],
        [sq(2, 2)]: ['queen', 1],
      },
      { round: 2 },
    );
    expect(legalMoves(g)).toEqual([
      { from: sq(3, 3), to: sq(2, 4), capture: true, target: 1 },
      { from: sq(3, 3), to: sq(4, 4), capture: true, target: 1 },
    ]);
  });

  it('there is no en passant', () => {
    let g = position(
      2,
      { [sq(3, 4)]: { type: 'pawn', owner: 0, target: 1 }, [sq(4, 6)]: ['pawn', 1] },
      { turn: 1, round: 2 },
    );
    g = act(g, moveBy(1, sq(4, 6), sq(4, 4)));
    expect(legalMoves(g).map((m) => m.to)).toEqual([sq(3, 5)]);
  });
});

describe('The first Round', () => {
  it('no piece may be captured in the first Round', () => {
    const pieces = { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['knight', 1] } as const;
    const first = position(2, { ...pieces }, { round: 1 });
    expect(legalMoves(first).some((m) => m.capture)).toBe(false);
    expect(() => act(first, moveBy(0, sq(0, 0), sq(0, 5)))).toThrow(/not legal/i);
    const second = position(2, { ...pieces }, { round: 2 });
    expect(legalMoves(second).filter((m) => m.capture)).toHaveLength(1);
  });

  it('the second Player cannot capture in the first Round either', () => {
    const g = position(2, { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['rook', 1] }, { turn: 1 });
    expect(legalMoves(g).some((m) => m.capture)).toBe(false);
  });
});

describe('Body Count', () => {
  it.each([
    ['pawn', 1],
    ['knight', 3],
    ['bishop', 3],
    ['rook', 5],
    ['queen', 9],
    ['king', 5],
  ] as const)('capturing a %s scores %i', (type, points) => {
    let g = position(
      2,
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: [type, 1], [sq(7, 7)]: ['rook', 1] },
      { round: 2 },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game?.scores).toEqual([points, 0]);
    expect(g.game?.pieces[sq(0, 5)]).toMatchObject({ type: 'rook', owner: 0 });
  });

  it('scores add up, and a move without a capture scores nothing', () => {
    let g = position(
      2,
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1], [sq(7, 5)]: ['pawn', 1] },
      { round: 2, scores: [3, 1] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)), moveBy(1, sq(7, 5), sq(7, 4)));
    expect(g.game?.scores).toEqual([12, 1]);
  });

  it('everyone sees every score', () => {
    const g = position(2, { [sq(0, 0)]: ['rook', 0] }, { scores: [4, 7] });
    for (const viewer of ['p0', 'p1', 'watcher']) {
      expect(viewFor(g, viewer).game?.scores).toEqual([4, 7]);
    }
  });
});

describe('The Round limit', () => {
  const kings = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1] } as const;

  it('the game ends after the last Player’s turn of the final Round', () => {
    let g = position(2, { ...kings }, { round: 3, scores: [2, 5] }, { roundLimit: 3 });
    g = act(g, moveBy(0, sq(0, 0), sq(0, 1)));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.phase).toBe('ended');
    expect(g.game?.round).toBe(3);
    expect(g.game?.ranking).toEqual([
      { seat: 1, score: 5, rank: 1 },
      { seat: 0, score: 2, rank: 2 },
    ]);
  });

  it('no move is accepted once the game has ended', () => {
    let g = position(2, { ...kings }, { turn: 1, round: 1 }, { roundLimit: 1 });
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(() => act(g, moveBy(0, sq(0, 0), sq(0, 1)))).toThrow(/no game/i);
    expect(viewFor(g, 'p0').game?.moves).toEqual([]);
  });

  it('Players level on score share a rank', () => {
    let g = position(2, { ...kings }, { turn: 1, scores: [4, 4] }, { roundLimit: 1 });
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(g.game?.ranking?.map((s) => s.rank)).toEqual([1, 1]);
  });

  it('a full game of shuffling rooks runs to the default limit of 25 Rounds', () => {
    let g = position(2, { [sq(0, 0)]: ['rook', 0], [sq(7, 7)]: ['rook', 1] });
    for (let round = 1; round <= 25; round++) {
      expect(g.phase).toBe('play');
      const up = round % 2 === 1;
      g = act(
        g,
        moveBy(0, sq(0, up ? 0 : 1), sq(0, up ? 1 : 0)),
        moveBy(1, sq(7, up ? 7 : 6), sq(7, up ? 6 : 7)),
      );
    }
    expect(g.phase).toBe('ended');
  });

  it('the host takes the table back to the lobby, keeping the Players', () => {
    let g = position(2, { ...kings }, { turn: 1 }, { roundLimit: 1 });
    g = act(g, moveBy(1, sq(7, 7), sq(7, 6)));
    expect(() => applyAction(g, 'p1', { type: 'toLobby' })).toThrow(/host/i);
    g = act(g, ['p0', { type: 'toLobby' }]);
    expect(g.phase).toBe('lobby');
    expect(g.game).toBeNull();
    expect(g.players).toHaveLength(2);
  });
});
