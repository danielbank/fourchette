import { describe, expect, it } from 'vitest';
import { createBoard, viewFor, type Game, type GameState, type Settings } from './index.ts';
import { act, moveBy, position, sq, type Placed } from './testing.ts';

describe('Regions', () => {
  it('are the four 4×4 quadrants at two Players, two to each home', () => {
    const board = createBoard(2);
    expect(board.regions.map((r) => r.cells.length)).toEqual([16, 16, 16, 16]);
    expect(board.regions.map((r) => r.home)).toEqual([0, 0, 1, 1]);
    expect(board.cell(sq(0, 0))!.region).toBe(0);
    expect(board.cell(sq(4, 3))!.region).toBe(1);
    expect(board.cell(sq(3, 4))!.region).toBe(2);
    expect(board.cell(sq(7, 7))!.region).toBe(3);
  });

  it('are the four home arms and the four central quadrants at four Players', () => {
    const board = createBoard(4);
    expect(board.regions.map((r) => r.cells.length)).toEqual([24, 24, 24, 24, 16, 16, 16, 16]);
    expect(board.regions.map((r) => r.home)).toEqual([0, 1, 2, 3, null, null, null, null]);
    // An arm is 8 wide by 3 deep, and holds the whole of its Player's Home Side.
    for (let seat = 0; seat < 4; seat++) {
      expect(board.homeCells(seat).every((id) => board.cell(id)!.region === seat)).toBe(true);
    }
    expect(board.cell(sq(3, 2))!.region).toBe(0);
    expect(board.cell(sq(3, 3))!.region).toBe(4);
    expect(board.cell(sq(10, 10))!.region).toBe(7);
  });

  it.each([3, 5, 6])('are six wedges of 21 cells on the hexagon board at %i Players', (players) => {
    const board = createBoard(players);
    expect(board.regions.map((r) => r.cells.length)).toEqual([21, 21, 21, 21, 21, 21]);
    // They meet at the centre cell, which belongs to none.
    expect(board.cell('0,0')!.region).toBeNull();
    // Each Player starts with the wedge behind their side; wedges behind empty sides are unowned.
    const owned = board.regions.flatMap((r) => (r.home === null ? [] : [r.home])).sort();
    expect(owned).toEqual([...Array(players).keys()]);
    for (let seat = 0; seat < players; seat++) {
      const mine = board.regions.findIndex((r) => r.home === seat);
      const inside = board.homeCells(seat).filter((id) => board.cell(id)!.region === mine);
      expect(inside.length).toBeGreaterThan(board.homeCells(seat).length / 2);
    }
  });

  it('every cell but the hexagon centre is in exactly one Region', () => {
    for (const players of [2, 3, 4, 5, 6]) {
      const board = createBoard(players);
      const listed = board.regions.flatMap((r) => r.cells);
      expect(new Set(listed).size).toBe(listed.length);
      expect(listed.length).toBe(board.cells.filter((c) => c.region !== null).length);
      expect(board.cells.filter((c) => c.region === null).length).toBe(
        players === 2 || players === 4 ? 0 : 1,
      );
    }
  });
});

const territories = (pieces: Placed, game: Partial<Game> = {}, settings: Partial<Settings> = {}) =>
  position(2, pieces, { round: 2, ...game }, { mode: 'territories', ...settings });
/** A king each, in the far corners of Regions 0 and 3. */
const idle = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1] } as const;
const shuffle = (seat: number, a: string, b: string) => (g: GameState) =>
  act(g, moveBy(seat, g.game!.pieces[a] ? a : b, g.game!.pieces[a] ? b : a));
const shuffle0 = shuffle(0, sq(0, 0), sq(0, 1));
const shuffle1 = shuffle(1, sq(7, 7), sq(7, 6));

describe('Territories', () => {
  it('home Regions start owned, and everyone sees who owns what', () => {
    const g = territories(idle);
    expect(g.game!.owners).toEqual([0, 0, 1, 1]);
    expect(viewFor(g, 'p1').game!.owners).toEqual([0, 0, 1, 1]);
    const four = position(4, {}, {}, { mode: 'territories' });
    expect(four.game!.owners).toEqual([0, 1, 2, 3, null, null, null, null]);
  });

  it('a Player scores a point for each Region they own as their turn starts', () => {
    let g = territories(idle, { turn: 1 });
    g = shuffle1(g);
    expect(g.game!.scores).toEqual([2, 0]);
    g = shuffle0(g);
    expect(g.game!.scores).toEqual([2, 2]);
  });

  it('a capture scores nothing', () => {
    let g = territories({ ...idle, [sq(0, 3)]: ['rook', 0], [sq(0, 6)]: ['knight', 1] });
    g = act(g, moveBy(0, sq(0, 3), sq(0, 6)));
    expect(g.game!.scores[0]).toBe(0);
  });

  it('a Region is taken by starting a turn as the only Player in it, not on arriving', () => {
    let g = territories({ ...idle, [sq(0, 3)]: ['rook', 0] });
    g = act(g, moveBy(0, sq(0, 3), sq(0, 4)));
    expect(g.game!.owners).toEqual([0, 0, 1, 1]);
    // Seat 1's turn starts: the rook is not theirs, so nothing changes hands, and they score 2.
    expect(g.game!.scores).toEqual([0, 2]);
    g = shuffle1(g);
    expect(g.game!.owners).toEqual([0, 0, 0, 1]);
    expect(g.game!.scores).toEqual([3, 2]);
  });

  it('ownership persists after the Player leaves, until another Player takes it', () => {
    let g = territories(
      { ...idle, [sq(0, 4)]: ['rook', 0], [sq(7, 5)]: ['rook', 1] },
      { owners: [0, 0, 0, 1] },
    );
    // The rook leaves Region 2, which stays its Player's.
    g = act(g, moveBy(0, sq(0, 4), sq(0, 3)));
    expect(g.game!.owners).toEqual([0, 0, 0, 1]);
    // Seat 1 moves in, and owns it once their next turn starts with them alone there.
    g = act(g, moveBy(1, sq(7, 5), sq(3, 5)));
    expect(g.game!.owners).toEqual([0, 0, 0, 1]);
    g = shuffle0(g);
    expect(g.game!.owners).toEqual([0, 0, 1, 1]);
  });

  it('a Region with two Players in it stays with its owner', () => {
    let g = territories({ ...idle, [sq(4, 3)]: ['rook', 0] });
    g = shuffle0(shuffle1(act(g, moveBy(0, sq(4, 3), sq(4, 4)))));
    expect(g.game!.owners).toEqual([0, 0, 1, 1]);
  });

  it('owning every Region at the start of your turn wins at once', () => {
    let g = territories(
      { [sq(0, 0)]: ['king', 0], [sq(2, 2)]: ['king', 1], [sq(7, 3)]: ['rook', 0] },
      { owners: [0, 0, 0, 1], scores: [0, 50] },
    );
    g = act(g, moveBy(0, sq(7, 3), sq(7, 4)));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(1, sq(2, 2), sq(2, 3)));
    expect(g.phase).toBe('ended');
    expect(g.game!.owners).toEqual([0, 0, 0, 0]);
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.result!.why).toMatch(/every Region/);
    expect(g.game!.ranking![0]).toMatchObject({ seat: 0, rank: 1 });
  });

  it('most points at the Round limit wins', () => {
    let g = territories(
      idle,
      { round: 3, scores: [5, 4], owners: [0, 1, 1, 1] },
      { roundLimit: 3 },
    );
    g = shuffle1(shuffle0(g));
    expect(g.game!.scores).toEqual([5, 7]);
    expect(g.game!.result).toEqual({ reason: 'roundLimit', winners: [1] });
  });

  it("an Eliminated Player's Regions become unowned, and they keep their points", () => {
    let g = position(
      4,
      {
        [sq(3, 0)]: ['king', 0],
        [sq(0, 3)]: ['king', 1],
        [sq(3, 13)]: ['king', 2],
        [sq(13, 3)]: ['king', 3],
        [sq(0, 6)]: ['rook', 0],
      },
      { round: 2, scores: [0, 9, 0, 0], owners: [0, 1, 2, 3, 1, null, null, null] },
      { mode: 'territories' },
    );
    g = act(g, moveBy(0, sq(0, 6), sq(0, 3)));
    expect(g.game!.eliminated).toEqual([false, true, false, false]);
    expect(g.game!.owners).toEqual([0, null, 2, 3, null, null, null, null]);
    expect(g.game!.scores[1]).toBe(9);
  });

  it('a sole survivor is credited every Region for each Round not played', () => {
    let g = territories(
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 20, scores: [1, 3] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    // Four Regions for each of the five Rounds left.
    expect(g.game!.scores).toEqual([21, 3]);
    expect(g.game!.result).toEqual({ reason: 'lastPlayer', winners: [0] });
  });

  it('an Eliminated Player still wins if their lead holds', () => {
    let g = territories(
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 24, scores: [1, 30] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game!.scores).toEqual([5, 30]);
    expect(g.game!.result).toEqual({ reason: 'lastPlayer', winners: [1] });
  });

  it('a piece on the hexagon centre is in no Region', () => {
    const board = createBoard(3);
    const kings: Placed = {};
    for (let seat = 0; seat < 3; seat++) kings[board.homeCells(seat)[3]!] = ['king', seat];
    let g = position(3, { ...kings, '0,1': ['rook', 0] }, { round: 2 }, { mode: 'territories' });
    const before = g.game!.owners;
    expect(before.filter((owner) => owner === null)).toHaveLength(3);
    g = act(g, moveBy(0, '0,1', '0,0'));
    expect(g.game!.owners).toEqual(before);
    expect(g.game!.scores).toEqual([0, 1, 0]);
  });

  it('other Modes leave the Regions out of the view', () => {
    expect(viewFor(position(2, idle), 'p0').game!.owners).toBeNull();
  });
});
