import { describe, expect, it } from 'vitest';
import {
  applyAction,
  createBoard,
  expire,
  legalMoves,
  nextDeadline,
  viewFor,
  type Action,
  type Game,
  type GameState,
  type Settings,
} from './index.ts';
import { lobby, position, sq, type Placed } from './testing.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const at = (now: number, g: GameState, seat: number, action: Action) =>
  applyAction(g, `p${seat}`, action, now).state;
const kings: Placed = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1], [sq(3, 1)]: ['pawn', 0] };
const three: Placed = { '-3,6': ['king', 0], '6,-3': ['king', 1], '-3,-3': ['king', 2] };

describe('A banked Clock', () => {
  const bank: Partial<Settings> = { mode: 'bodyCount', clock: { kind: 'bank', ms: MINUTE } };
  const banked = (players: number, pieces: Placed, game: Partial<Game> = {}) =>
    position(
      players,
      pieces,
      { round: 2, turnStarted: 1000, banks: Array(players).fill(MINUTE), ...game },
      bank,
    );

  it('gives every Player a bank when the game starts', () => {
    const g = at(0, lobby(2, bank), 0, { type: 'start' });
    expect(g.game!.banks).toEqual([MINUTE, MINUTE]);
    expect(lobby(2).settings.clock).toEqual({ kind: 'none' });
    expect(at(0, lobby(2), 0, { type: 'start' }).game!.banks).toBeNull();
  });

  it('takes the time a move took off the mover’s bank, and starts the next Player’s turn', () => {
    const g = at(11_000, banked(2, kings), 0, { type: 'move', from: sq(0, 0), to: sq(0, 1) });
    expect(g.game!.banks).toEqual([50_000, MINUTE]);
    expect(g.game!.turnStarted).toBe(11_000);
    expect(nextDeadline(g)).toBe(11_000 + MINUTE);
  });

  it('does nothing until the bank is empty', () => {
    const g = banked(2, kings);
    expect(nextDeadline(g)).toBe(1000 + MINUTE);
    expect(expire(g, 1000 + MINUTE - 1).state).toEqual(g);
  });

  it('reaching zero eliminates the Player and removes their pieces, scoring for nobody', () => {
    const g = expire(banked(3, three, { scores: [4, 0, 0] }), 1000 + MINUTE).state;
    expect(g.game!.eliminated).toEqual([true, false, false]);
    expect(Object.values(g.game!.pieces).some((p) => p.owner === 0)).toBe(false);
    expect(g.game!.banks).toEqual([0, MINUTE, MINUTE]);
    expect(g.game!.scores).toEqual([4, 0, 0]);
    // Play passes on, and the next Player's time runs from the moment the bank ran out.
    expect(g.phase).toBe('play');
    expect(g.game!.turn).toBe(1);
    expect(g.game!.turnStarted).toBe(1000 + MINUTE);
  });

  it('a move that arrives after the bank ran out is too late', () => {
    const late = () =>
      at(1000 + MINUTE + 5, banked(3, three), 0, { type: 'move', from: '-3,6', to: '-2,5' });
    expect(late).toThrow('It is not your turn');
  });

  it('with two Players, running out of time ends the game', () => {
    const g = expire(banked(2, kings, { scores: [0, 3] }), 1000 + MINUTE).state;
    expect(g.phase).toBe('ended');
    expect(g.game!.result!.winners).toEqual([1]);
  });

  it('a bank that has been drawn on runs out sooner', () => {
    const g = banked(2, kings, { banks: [5 * SECOND, MINUTE] });
    expect(nextDeadline(g)).toBe(6000);
    expect(expire(g, 6000).state.game!.eliminated).toEqual([true, false]);
  });
});

describe('A Fixed Clock', () => {
  const fixed: Partial<Settings> = { mode: 'bodyCount', clock: { kind: 'fixed', ms: 30 * SECOND } };
  const timed = (pieces: Placed, game: Partial<Game> = {}) =>
    position(2, pieces, { round: 2, turnStarted: 1000, ...game }, fixed);

  it('gives the same time for every turn', () => {
    let g = timed(kings);
    expect(nextDeadline(g)).toBe(31_000);
    g = at(2000, g, 0, { type: 'move', from: sq(0, 0), to: sq(0, 1) });
    expect(nextDeadline(g)).toBe(32_000);
    expect(g.game!.banks).toBeNull();
  });

  it('reaching zero makes a random legal move, and the Player stays in', () => {
    const before = timed(kings);
    const legal = legalMoves(before).map((m) => `${m.from}>${m.to}`);
    const g = expire(before, 31_000).state;
    const { from, to } = g.game!.lastMove!;
    expect(legal).toContain(`${from}>${to}`);
    expect(g.game!.eliminated).toEqual([false, false]);
    expect(g.game!.turn).toBe(1);
    expect(g.game!.turnStarted).toBe(31_000);
  });

  it('a pawn moved for its Player is given a Target', () => {
    const g = expire(timed({ [sq(3, 1)]: ['pawn', 0], [sq(7, 7)]: ['king', 1] }), 31_000).state;
    const pawn = Object.values(g.game!.pieces).find((p) => p.owner === 0)!;
    expect(pawn).toMatchObject({ type: 'pawn', target: 1 });
  });

  it('plays every turn that came due while nobody was looking', () => {
    const g = expire(timed(kings), 1000 + 95 * SECOND).state;
    // Turns came due at 31, 61 and 91 seconds.
    expect(g.game!.plies).toBe(3);
    expect(g.game!.turnStarted).toBe(91_000);
  });

  it('picks its move from the seeded generator, so a replay is the same', () => {
    expect(expire(timed(kings), 31_000).state).toEqual(expire(timed(kings), 31_000).state);
  });
});

describe('No Clock', () => {
  it('never comes due', () => {
    const g = position(2, kings, { round: 2 });
    expect(nextDeadline(g)).toBeNull();
    expect(expire(g, 9e15).state).toEqual(g);
  });
});

describe('The Setup Timer', () => {
  const timer: Partial<Settings> = { setupTimer: 2 * MINUTE };
  const buy = (force: object): Action => ({ type: 'draft', force }) as Action;
  const ready: Action = { type: 'ready', ready: true };
  /** Seats are drawn at random: the seat of Player pn. */
  const seatOf = (g: GameState, n: number) => g.game!.seats.indexOf(`p${n}`);

  it('runs from the moment the Draft opens, and is off unless the table sets it', () => {
    const g = at(5000, lobby(2, timer), 0, { type: 'start' });
    expect(g.game!.draft.deadline).toBe(5000 + 2 * MINUTE);
    expect(nextDeadline(g)).toBe(5000 + 2 * MINUTE);
    expect(nextDeadline(at(5000, lobby(2), 0, { type: 'start' }))).toBeNull();
  });

  it('in the Draft, a legal list locks as it stands', () => {
    let g = at(0, lobby(2, timer), 0, { type: 'start' });
    g = at(1000, g, 0, buy({ king: 1, pawn: 2 }));
    g = expire(g, 2 * MINUTE).state;
    expect(g.phase).toBe('deploy');
    expect(g.game!.draft.forces[seatOf(g, 0)]).toMatchObject({ king: 1, pawn: 2, queen: 0 });
  });

  it('an empty list becomes pawns up to the Budget and the Force Cap', () => {
    const g = expire(at(0, lobby(2, timer), 0, { type: 'start' }), 2 * MINUTE).state;
    expect(g.game!.draft.forces).toEqual([
      expect.objectContaining({ pawn: 16, king: 0 }),
      expect.objectContaining({ pawn: 16, king: 0 }),
    ]);
    const six = expire(at(0, lobby(6, timer), 0, { type: 'start' }), 2 * MINUTE).state;
    expect(six.game!.draft.forces[0]).toMatchObject({ pawn: 9 });
  });

  it('a list missing a required piece becomes the required pieces plus pawns', () => {
    const flag = { ...timer, mode: 'reverseCaptureTheFlag' } as const;
    let g = at(0, lobby(2, flag), 0, { type: 'start' });
    g = at(1000, g, 0, buy({ queen: 2 }));
    g = at(1000, g, 1, buy({ king: 1, rook: 1 }));
    g = expire(g, 2 * MINUTE).state;
    expect(g.game!.draft.forces[seatOf(g, 0)]).toMatchObject({ king: 1, pawn: 15, queen: 0 });
    expect(g.game!.draft.forces[seatOf(g, 1)]).toMatchObject({ king: 1, rook: 1, pawn: 0 });
    // At five and six Players the Budget is the limit: a king and thirteen points of pawns will not fit nine cells.
    const six = expire(at(0, lobby(6, flag), 0, { type: 'start' }), 2 * MINUTE).state;
    expect(six.game!.draft.forces[0]).toMatchObject({ king: 1, pawn: 8 });
  });

  it('the Deployment gets its own full time, from when the Draft ends', () => {
    let g = at(0, lobby(2, timer), 0, { type: 'start' });
    g = at(1000, g, 0, buy({ king: 1 }));
    g = at(2000, g, 1, buy({ king: 1 }));
    g = at(3000, at(3000, g, 0, ready), 1, ready);
    expect(g.phase).toBe('deploy');
    expect(g.game!.deploy.deadline).toBe(3000 + 2 * MINUTE);
    expect(
      expire(expire(at(0, lobby(2, timer), 0, { type: 'start' }), 2 * MINUTE).state, 0).state.game!
        .deploy.deadline,
    ).toBe(4 * MINUTE);
  });

  it('in the Deployment, what is left is placed: pawns frontmost, the rest rearmost', () => {
    let g = at(0, lobby(2, timer), 0, { type: 'start' });
    g = at(0, g, 0, buy({ king: 1, rook: 1, pawn: 3 }));
    g = at(0, g, 1, buy({ king: 1, pawn: 1 }));
    g = at(0, at(0, g, 0, ready), 1, ready);
    const board = createBoard(2);
    const seat = seatOf(g, 0);
    const home = board.homeCells(seat).map((id) => board.cell(id)!);
    const corner = home.find((c) => !c.backRow)!.id;
    g = at(1000, g, 0, { type: 'deploy', cells: { [corner]: 'rook' } });
    g = expire(g, 2 * MINUTE).state;
    expect(g.phase).toBe('play');
    // The rook stays where its Player put it.
    expect(g.game!.pieces[corner]).toEqual({ type: 'rook', owner: seat });
    const mine = Object.entries(g.game!.pieces).filter(([, p]) => p.owner === seat);
    expect(mine).toHaveLength(5);
    for (const [cell, piece] of mine) {
      if (piece.type === 'pawn') expect(board.cell(cell)!.backRow).toBe(false);
      if (piece.type === 'king') expect(board.cell(cell)!.backRow).toBe(true);
    }
    // And the first Player's Clock starts as play begins.
    expect(g.game!.turnStarted).toBe(2 * MINUTE);
  });

  it('a Player who is already Ready is left alone', () => {
    let g = at(0, lobby(2, timer), 0, { type: 'start' });
    g = at(0, g, 0, buy({ king: 1 }));
    g = at(0, g, 1, buy({ king: 1, pawn: 1 }));
    g = at(0, at(0, g, 0, ready), 1, ready);
    const seat = seatOf(g, 0);
    const cell = createBoard(2).homeCells(seat)[0]!;
    g = at(0, at(0, g, 0, { type: 'deploy', cells: { [cell]: 'king' } }), 0, ready);
    g = expire(g, 2 * MINUTE).state;
    expect(g.game!.pieces[cell]).toEqual({ type: 'king', owner: seat });
  });

  it('every device is told the time and what comes due next', () => {
    const g = at(5000, lobby(2, timer), 0, { type: 'start' });
    expect(viewFor(g, 'p1', 6000)).toMatchObject({ now: 6000, deadline: 5000 + 2 * MINUTE });
  });
});
