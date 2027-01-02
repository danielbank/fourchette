import { describe, expect, it } from 'vitest';
import { createBoard, legalMoves, viewFor, type Game, type Settings } from './index.ts';
import { act, lobby, moveBy, position, sq, type Placed } from './testing.ts';

const flag = (pieces: Placed, game: Partial<Game> = {}, settings: Partial<Settings> = {}) =>
  position(2, pieces, { round: 2, ...game }, { mode: 'reverseCaptureTheFlag', ...settings });
const backRow = (players: number, seat: number) =>
  createBoard(players)
    .cells.filter((c) => c.home === seat && c.backRow)
    .map((c) => c.id);

describe('Rows from a Back Row', () => {
  it('count the rows still to cross on the two-Player board', () => {
    const board = createBoard(2);
    expect(board.rowsFrom(sq(0, 4), 1)).toBe(3);
    expect(board.rowsFrom(sq(0, 4), 0)).toBe(4);
    expect(board.rowsFrom(sq(5, 7), 1)).toBe(0);
  });

  it.each([2, 3, 4, 5, 6])('are none on the Back Row itself at %i Players', (players) => {
    const board = createBoard(players);
    for (let seat = 0; seat < players; seat++) {
      for (const id of board.homeCells(seat)) {
        expect(board.rowsFrom(id, seat)).toBe(board.cell(id)!.backRow ? 0 : 1);
      }
    }
  });

  it('reach right across the bigger boards', () => {
    expect(createBoard(4).rowsFrom(backRow(4, 0)[0]!, 2)).toBe(13);
    expect(createBoard(6).rowsFrom(backRow(6, 0)[0]!, 3)).toBe(12);
    expect(createBoard(6).rowsFrom('0,0', 4)).toBe(6);
  });
});

describe('Reverse Capture the Flag', () => {
  it('a king on a Back Row wins only when its Player next starts a turn with it there', () => {
    let g = flag({ [sq(4, 6)]: ['king', 0], [sq(0, 3)]: ['rook', 1] });
    g = act(g, moveBy(0, sq(4, 6), sq(4, 7)));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(1, sq(0, 3), sq(0, 2)));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.result!.why).toMatch(/Back Row/);
  });

  it('a king taken off the Back Row before then wins nothing', () => {
    let g = flag({
      [sq(4, 6)]: ['king', 0],
      [sq(0, 0)]: ['knight', 0],
      [sq(0, 7)]: ['rook', 1],
    });
    g = act(g, moveBy(0, sq(4, 6), sq(4, 7)), moveBy(1, sq(0, 7), sq(4, 7)));
    expect(g.phase).toBe('play');
    expect(g.game!.scores).toEqual([0, 0]);
  });

  it("a king on its own Player's Back Row wins nothing", () => {
    let g = flag({ [sq(4, 0)]: ['king', 0], [sq(4, 7)]: ['king', 1] }, { turn: 1 });
    g = act(g, moveBy(1, sq(4, 7), sq(3, 7)), moveBy(0, sq(4, 0), sq(3, 0)));
    expect(g.phase).toBe('play');
  });

  it('the first Player in turn order to qualify wins', () => {
    let g = flag({
      [sq(4, 7)]: ['king', 0],
      [sq(4, 0)]: ['king', 1],
      [sq(0, 3)]: ['rook', 1],
    });
    // Both kings stand on a Back Row; it is seat 1 whose turn starts first.
    g = act(g, moveBy(0, sq(4, 7), sq(3, 7)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [1] });
  });

  it('a Player with no king plays on, and wins after promoting a pawn to a king', () => {
    let g = flag({
      [sq(3, 6)]: { type: 'pawn', owner: 0, target: 1 },
      [sq(0, 3)]: ['rook', 1],
    });
    expect(legalMoves(g).map((m) => m.promote)).toContain('king');
    g = act(g, ['p0', { type: 'move', from: sq(3, 6), to: sq(3, 7), promote: 'king' }]);
    expect(g.game!.pieces[sq(3, 7)]).toEqual({ type: 'king', owner: 0 });
    // Promotion on the Back Row is not a win at once: the king must survive the trip round.
    expect(g.phase).toBe('play');
    g = act(g, moveBy(1, sq(0, 3), sq(0, 2)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
  });

  it('with king promotion off, a pawn cannot become a king', () => {
    const g = flag(
      { [sq(3, 6)]: { type: 'pawn', owner: 0, target: 1 }, [sq(0, 3)]: ['rook', 1] },
      {},
      { kingPromotion: false },
    );
    expect(legalMoves(g).map((m) => m.promote)).toEqual(['queen', 'rook', 'bishop', 'knight']);
    expect(() =>
      act(g, ['p0', { type: 'move', from: sq(3, 6), to: sq(3, 7), promote: 'king' }]),
    ).toThrow('That move is not legal');
  });

  it('king promotion is off in other Modes unless the table turns it on', () => {
    const pieces: Placed = {
      [sq(3, 6)]: { type: 'pawn', owner: 0, target: 1 },
      [sq(0, 3)]: ['rook', 1],
    };
    const promotions = (settings: Partial<Settings>) =>
      legalMoves(position(2, pieces, { round: 2 }, settings)).map((m) => m.promote);
    expect(promotions({ mode: 'bodyCount' })).not.toContain('king');
    expect(promotions({ mode: 'kingOfTheHill' })).not.toContain('king');
    expect(promotions({ mode: 'bodyCount', kingPromotion: true })).toContain('king');
  });

  it("an Eliminated Player's Back Row is not a goal line", () => {
    const [goal] = backRow(4, 1);
    let g = position(
      4,
      {
        [goal!]: ['king', 0],
        [backRow(4, 2)[0]!]: ['rook', 2],
        [backRow(4, 3)[0]!]: ['rook', 3],
      },
      { round: 2, turn: 3, eliminated: [false, true, false, false] },
      { mode: 'reverseCaptureTheFlag' },
    );
    const [from, to] = [backRow(4, 3)[0]!, backRow(4, 3)[1]!];
    g = act(g, moveBy(3, from, to));
    expect(g.game!.turn).toBe(0);
    expect(g.phase).toBe('play');
  });

  it('an empty side of the hexagon board is not a goal line', () => {
    const board = createBoard(3);
    // The far edge, opposite seat 0, has no Player at three.
    expect(board.cell('3,-6')!.home).toBeNull();
    let g = position(
      3,
      { '3,-6': ['king', 0], [backRow(3, 1)[0]!]: ['rook', 1], [backRow(3, 2)[0]!]: ['rook', 2] },
      { round: 2, turn: 2 },
      { mode: 'reverseCaptureTheFlag' },
    );
    g = act(g, moveBy(2, backRow(3, 2)[0]!, backRow(3, 2)[1]!));
    expect(g.game!.turn).toBe(0);
    expect(g.phase).toBe('play');
  });

  it('a capture scores nothing, and the last Player left wins at once', () => {
    let g = flag({ [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['king', 1] });
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game!.scores).toEqual([0, 0]);
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
  });

  it('everyone sees how many rows each Player is from a Back Row', () => {
    const g = flag({ [sq(0, 4)]: ['king', 0], [sq(3, 3)]: ['king', 0], [sq(7, 6)]: ['rook', 1] });
    expect(viewFor(g, 'p1').game!.kingRows).toEqual([3, null]);
    expect(viewFor(position(2, {}), 'p0').game!.kingRows).toBeNull();
  });
});

describe('Reverse Capture the Flag at the Round limit', () => {
  const last = { round: 3 };
  const limit = { roundLimit: 3 };

  it('the king nearest a surviving enemy Back Row wins', () => {
    let g = flag({ [sq(0, 4)]: ['king', 0], [sq(7, 5)]: ['king', 1] }, last, limit);
    g = act(g, moveBy(0, sq(0, 4), sq(1, 4)), moveBy(1, sq(7, 5), sq(6, 5)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.result!.why).toMatch(/nearest/);
  });

  it('a Player with no king is not in the running', () => {
    let g = flag({ [sq(0, 1)]: ['king', 0], [sq(7, 1)]: ['rook', 1] }, last, limit);
    g = act(g, moveBy(0, sq(0, 1), sq(1, 1)), moveBy(1, sq(7, 1), sq(6, 1)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
  });

  it('kings equally near play Sudden Death, which the nearer king then wins', () => {
    let g = flag({ [sq(0, 4)]: ['king', 0], [sq(7, 3)]: ['king', 1] }, last, limit);
    g = act(g, moveBy(0, sq(0, 4), sq(1, 4)), moveBy(1, sq(7, 3), sq(6, 3)));
    expect(g.phase).toBe('play');
    expect(g.game!.suddenDeath).toBe(1);
    g = act(g, moveBy(0, sq(1, 4), sq(1, 5)), moveBy(1, sq(6, 3), sq(7, 3)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
  });

  it('the normal win still applies during Sudden Death', () => {
    let g = flag(
      { [sq(0, 6)]: ['king', 0], [sq(7, 1)]: ['king', 1] },
      { round: 4, suddenDeath: 1 },
      limit,
    );
    g = act(g, moveBy(0, sq(0, 6), sq(0, 7)), moveBy(1, sq(7, 1), sq(6, 1)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.result!.why).toMatch(/Back Row/);
  });

  it('kings still equally near after five extra Rounds share the win', () => {
    let g = flag(
      { [sq(0, 4)]: ['king', 0], [sq(7, 3)]: ['king', 1] },
      { round: 8, suddenDeath: 5 },
      limit,
    );
    g = act(g, moveBy(0, sq(0, 4), sq(1, 4)), moveBy(1, sq(7, 3), sq(6, 3)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0, 1] });
  });

  it('with no king on the board, the Players still in share it after Sudden Death', () => {
    let g = flag({ [sq(0, 4)]: ['rook', 0], [sq(7, 3)]: ['rook', 1] }, last, limit);
    g = act(g, moveBy(0, sq(0, 4), sq(1, 4)), moveBy(1, sq(7, 3), sq(6, 3)));
    expect(g.game!.suddenDeath).toBe(1);
    g = { ...g, game: { ...g.game!, suddenDeath: 5 } };
    g = act(g, moveBy(0, sq(1, 4), sq(0, 4)), moveBy(1, sq(6, 3), sq(7, 3)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0, 1] });
  });
});

describe('The king minimum in the Draft', () => {
  const drafting = (settings: Partial<Settings>) =>
    act(lobby(2, settings), ['p0', { type: 'start' }]);
  const buy = (force: object) => ['p0', { type: 'draft', force }] as never;
  const ready = ['p0', { type: 'ready', ready: true }] as never;

  it('Reverse Capture the Flag needs a king before a Player can be Ready', () => {
    let g = drafting({ mode: 'reverseCaptureTheFlag' });
    g = act(g, buy({ pawn: 3 }));
    expect(() => act(g, ready)).toThrow('Draft at least 1 king before you are Ready');
    g = act(g, buy({ pawn: 3, king: 1 }), ready);
    expect(g.game!.draft.ready).toContain(true);
    expect(viewFor(g, 'p0').draftBlocked).toBeNull();
  });

  it('a Player is told what still stops them being Ready', () => {
    let g = drafting({ mode: 'reverseCaptureTheFlag' });
    expect(viewFor(g, 'p0').draftBlocked).toBe('Draft at least one piece before you are Ready');
    g = act(g, buy({ pawn: 3 }));
    expect(viewFor(g, 'p0').draftBlocked).toBe('Draft at least 1 king before you are Ready');
  });

  it('the table can lower the minimum to none, and other Modes have none', () => {
    const none = act(drafting({ mode: 'reverseCaptureTheFlag', kingMinimum: 0 }), buy({ pawn: 3 }));
    expect(act(none, ready).game!.draft.ready).toContain(true);
    const other = act(drafting({ mode: 'bodyCount' }), buy({ pawn: 3 }));
    expect(act(other, ready).game!.draft.ready).toContain(true);
  });

  it('the game cannot start while the minimum costs more than the Budget', () => {
    const g = lobby(2, { mode: 'reverseCaptureTheFlag', budget: 4 });
    expect(viewFor(g, 'p0').startBlocked).toMatch(/Budget/);
    expect(() => act(g, ['p0', { type: 'start' }])).toThrow(/Budget/);
  });
});
