import { describe, expect, it } from 'vitest';
import { createBoard, viewFor, type Game, type GameState, type Settings } from './index.ts';
import { act, moveBy, position, sq, type Placed } from './testing.ts';

const hill = (players: number) =>
  createBoard(players)
    .cells.filter((c) => c.hill)
    .map((c) => c.id)
    .sort();

describe('The Hill', () => {
  it('is the central 2×2 on both square boards', () => {
    expect(hill(2)).toEqual(['3,3', '3,4', '4,3', '4,4']);
    expect(hill(4)).toEqual(['6,6', '6,7', '7,6', '7,7']);
  });

  it('is the centre cell at three Players', () => {
    expect(hill(3)).toEqual(['0,0']);
  });

  it('is the centre cell and its ring, seven cells, at five and six Players', () => {
    const seven = ['-1,0', '-1,1', '0,-1', '0,0', '0,1', '1,-1', '1,0'];
    expect(hill(5)).toEqual(seven);
    expect(hill(6)).toEqual(seven);
  });

  it('holds no Home Side cell', () => {
    for (const players of [2, 3, 4, 5, 6]) {
      expect(createBoard(players).cells.some((c) => c.hill && c.home !== null)).toBe(false);
    }
  });
});

const koth = (pieces: Placed, game: Partial<Game> = {}, settings: Partial<Settings> = {}) =>
  position(2, pieces, { round: 2, ...game }, { mode: 'kingOfTheHill', ...settings });
/** Far corners: a king each that can shuffle without going near the Hill. */
const idle = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1] } as const;
const shuffle0 = (g: GameState) =>
  act(
    g,
    moveBy(
      0,
      g.game!.pieces[sq(0, 0)] ? sq(0, 0) : sq(0, 1),
      g.game!.pieces[sq(0, 0)] ? sq(0, 1) : sq(0, 0),
    ),
  );
const shuffle1 = (g: GameState) =>
  act(
    g,
    moveBy(
      1,
      g.game!.pieces[sq(7, 7)] ? sq(7, 7) : sq(7, 6),
      g.game!.pieces[sq(7, 7)] ? sq(7, 6) : sq(7, 7),
    ),
  );

describe('King of the Hill', () => {
  it('a Player who starts their turn with the most on the Hill scores a point', () => {
    let g = koth({ ...idle, [sq(3, 3)]: ['knight', 0] }, { turn: 1 });
    g = shuffle1(g);
    expect(g.game!.scores).toEqual([1, 0]);
    // And again each time their turn comes round.
    g = shuffle1(shuffle0(g));
    expect(g.game!.scores).toEqual([2, 0]);
  });

  it('the point is scored at the start of the turn, not on arriving', () => {
    let g = koth({ ...idle, [sq(2, 1)]: ['knight', 0] });
    g = act(g, moveBy(0, sq(2, 1), sq(3, 3)));
    expect(g.game!.scores).toEqual([0, 0]);
    g = shuffle1(g);
    expect(g.game!.scores).toEqual([1, 0]);
  });

  it('only the Player whose turn is starting can score', () => {
    // Seat 1 holds the Hill, and it is seat 0's turn that starts.
    let g = koth({ ...idle, [sq(4, 4)]: ['rook', 1] }, { turn: 1 });
    g = shuffle1(g);
    expect(g.game!.scores).toEqual([0, 0]);
    g = shuffle0(g);
    expect(g.game!.scores).toEqual([0, 1]);
  });

  it('every piece counts one and a king two', () => {
    // A king against two pieces: level, so nobody scores.
    let g = koth(
      {
        [sq(3, 3)]: ['king', 0],
        [sq(0, 0)]: ['rook', 0],
        [sq(4, 4)]: ['rook', 1],
        [sq(4, 3)]: ['pawn', 1],
        [sq(7, 7)]: ['king', 1],
      },
      { turn: 1 },
    );
    g = shuffle1(g);
    expect(g.game!.scores).toEqual([0, 0]);
    // A king against one piece: the king's side has more.
    g = koth(
      {
        [sq(3, 3)]: ['king', 0],
        [sq(0, 0)]: ['rook', 0],
        [sq(4, 4)]: ['rook', 1],
        [sq(7, 7)]: ['king', 1],
      },
      { turn: 1 },
    );
    expect(shuffle1(g).game!.scores).toEqual([1, 0]);
  });

  it('a tie for most scores nobody, and the most must beat every other Player', () => {
    let g = position(
      3,
      {
        '0,0': ['rook', 0],
        '-3,6': ['king', 0],
        '6,-3': ['king', 1],
        '-3,-3': ['king', 2],
      },
      { round: 2, turn: 2 },
      { mode: 'kingOfTheHill' },
    );
    g = act(g, moveBy(2, '-3,-3', '-2,-3'));
    expect(g.game!.scores).toEqual([1, 0, 0]);
    const level = koth(
      { ...idle, [sq(3, 3)]: ['knight', 0], [sq(4, 4)]: ['bishop', 1] },
      { turn: 1 },
    );
    expect(shuffle0(shuffle1(level)).game!.scores).toEqual([0, 0]);
  });

  it('an empty Hill scores nobody', () => {
    expect(shuffle0(shuffle1(koth({ ...idle }, { turn: 1 }))).game!.scores).toEqual([0, 0]);
  });

  it('a capture scores nothing in this Mode', () => {
    let g = koth({ ...idle, [sq(0, 5)]: ['rook', 0], [sq(5, 5)]: ['queen', 1] });
    g = act(g, moveBy(0, sq(0, 5), sq(5, 5)));
    expect(g.game!.scores).toEqual([0, 0]);
  });

  it('most points at the Round limit wins', () => {
    let g = koth({ ...idle }, { turn: 1, scores: [3, 5] }, { roundLimit: 2 });
    g = shuffle1(g);
    expect(g.game!.result).toEqual({ reason: 'roundLimit', winners: [1] });
  });

  it('everyone sees how much each Player has on the Hill', () => {
    const g = koth({ ...idle, [sq(3, 3)]: ['king', 0], [sq(4, 4)]: ['rook', 1] });
    for (const viewer of ['p0', 'p1', 'watching']) {
      expect(viewFor(g, viewer).game!.onHill).toEqual([2, 1]);
    }
    expect(viewFor(position(2, { ...idle }), 'p0').game!.onHill).toBeNull();
  });
});

describe('A King of the Hill tie on points', () => {
  const last = { roundLimit: 3 };

  it('goes to the tied Player who touched the Hill most recently', () => {
    // Both step onto the Hill in the final Round, seat 1 after seat 0.
    let g = koth(
      { ...idle, [sq(2, 1)]: ['knight', 0], [sq(5, 6)]: ['knight', 1] },
      { round: 3, scores: [4, 4] },
      last,
    );
    g = act(g, moveBy(0, sq(2, 1), sq(3, 3)), moveBy(1, sq(5, 6), sq(4, 4)));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [1] });
    expect(g.game!.result!.why).toMatch(/touch/i);
  });

  it('a move from one Hill cell to another is not a touch', () => {
    let g = koth(
      { ...idle, [sq(3, 1)]: ['rook', 0], [sq(4, 6)]: ['rook', 1] },
      { round: 2, scores: [4, 4] },
      last,
    );
    // Seat 0 touches, then seat 1 touches; neither scores, each holding one cell.
    g = act(g, moveBy(0, sq(3, 1), sq(3, 3)), moveBy(1, sq(4, 6), sq(4, 4)));
    expect(g.game!.scores).toEqual([4, 4]);
    // Seat 0 then only shifts along the Hill: seat 1's touch is still the latest.
    g = act(g, moveBy(0, sq(3, 3), sq(3, 4)), shuffle1Move(g));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [1] });
  });

  it('capturing onto the Hill from outside is a touch', () => {
    let g = koth(
      { ...idle, [sq(3, 1)]: ['rook', 0], [sq(4, 6)]: ['rook', 1], [sq(4, 4)]: ['pawn', 0] },
      { round: 3, scores: [4, 4] },
      last,
    );
    g = act(g, moveBy(0, sq(3, 1), sq(3, 3)), moveBy(1, sq(4, 6), sq(4, 4)));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [1] });
  });

  it('ignores a touch by a Player who is not in the tie', () => {
    let g = position(
      3,
      {
        '-3,6': ['king', 0],
        '6,-3': ['king', 1],
        '-3,-3': ['king', 2],
        '0,2': ['rook', 0],
        '0,-3': ['rook', 2],
      },
      { round: 3, scores: [4, 4, 1] },
      { mode: 'kingOfTheHill', roundLimit: 3 },
    );
    // Seat 0 touches the Hill; seat 2, out of the running, takes it from them afterwards.
    g = act(g, moveBy(0, '0,2', '0,0'), moveBy(1, '6,-3', '5,-3'), moveBy(2, '0,-3', '0,0'));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
  });

  it('is played as Sudden Death when no tied Player ever touched the Hill', () => {
    let g = koth({ ...idle }, { round: 3, scores: [4, 4] }, last);
    g = shuffle1(shuffle0(g));
    expect(g.phase).toBe('play');
    expect(g.game!.suddenDeath).toBe(1);
  });
});

describe('The last Player in King of the Hill', () => {
  it('is credited a point for every Round not played', () => {
    let g = koth(
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 20, scores: [2, 6] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game!.scores).toEqual([7, 6]);
    expect(g.game!.result).toEqual({ reason: 'lastPlayer', winners: [0] });
  });

  it('can still lose to the points an Eliminated Player had', () => {
    let g = koth(
      { [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] },
      { round: 24, scores: [2, 6] },
    );
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.game!.result).toEqual({ reason: 'lastPlayer', winners: [1] });
  });
});

const lastMan = (pieces: Placed, game: Partial<Game> = {}, settings: Partial<Settings> = {}) =>
  position(
    2,
    pieces,
    { round: 2, ...game },
    { mode: 'lastManOnTheHill', roundLimit: 3, ...settings },
  );

describe('Last Man on the Hill', () => {
  it('scores nothing before the Round limit, whoever holds the Hill', () => {
    let g = lastMan({ ...idle, [sq(3, 3)]: ['knight', 0] }, { turn: 1 });
    g = shuffle0(shuffle1(g));
    expect(g.game!.scores).toEqual([0, 0]);
    expect(g.phase).toBe('play');
  });

  it('after the final Round, the first Player to start a turn alone on the Hill wins', () => {
    let g = lastMan({ ...idle, [sq(3, 3)]: ['knight', 0] }, { round: 3, turn: 1 });
    g = shuffle1(g);
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.ranking!.map((s) => [s.seat, s.rank])).toEqual([
      [0, 1],
      [1, 2],
    ]);
  });

  it('a Player alone on the Hill must still wait for their own turn to start', () => {
    let g = lastMan({ ...idle, [sq(3, 3)]: ['knight', 1] }, { round: 3, turn: 1 });
    // The extra Round opens with seat 0's turn; seat 1 wins when theirs comes.
    g = shuffle1(g);
    expect(g.phase).toBe('play');
    expect(g.game!.suddenDeath).toBe(1);
    g = shuffle0(g);
    expect(g.game!.result).toMatchObject({ winners: [1] });
  });

  it('nobody wins while the Hill is shared, and driving the other off wins it', () => {
    let g = lastMan(
      { ...idle, [sq(3, 3)]: ['rook', 0], [sq(4, 4)]: ['knight', 1] },
      { round: 3, turn: 1 },
    );
    g = shuffle0(shuffle1(g));
    g = shuffle1(g);
    expect(g.phase).toBe('play');
    // Seat 0 takes the knight from the Hill's other cell, and starts their next turn alone.
    g = act(g, moveBy(0, sq(3, 3), sq(3, 4)), shuffle1Move(g));
    expect(g.phase).toBe('play');
    g = act(g, moveBy(0, sq(3, 4), sq(4, 4)));
    expect(g.phase).toBe('play');
    g = shuffle1(g);
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
  });

  it('after five extra Rounds the Player with the most on the Hill wins', () => {
    let g = lastMan(
      { ...idle, [sq(3, 3)]: ['king', 0], [sq(0, 0)]: ['rook', 0], [sq(4, 4)]: ['knight', 1] },
      { round: 3, turn: 1 },
    );
    // Round 3 is finished, then five extra Rounds are shuffled away at the edges.
    g = shuffle1(g);
    for (let extra = 1; extra <= 5; extra++) {
      expect(g.game).toMatchObject({ suddenDeath: extra });
      g = shuffle1(rookShuffle(g));
    }
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.result!.why).toMatch(/most/i);
  });

  it('a tie for most after five extra Rounds is shared', () => {
    let g = lastMan(
      { ...idle, [sq(3, 3)]: ['rook', 0], [sq(4, 4)]: ['knight', 1] },
      { round: 3, turn: 1 },
    );
    g = shuffle1(g);
    for (let extra = 1; extra <= 5; extra++) g = shuffle1(shuffle0(g));
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0, 1] });
  });

  it('an empty Hill after five extra Rounds is shared by the Players still in', () => {
    let g = lastMan({ ...idle }, { round: 3, turn: 1 });
    g = shuffle1(g);
    for (let extra = 1; extra <= 5; extra++) g = shuffle1(shuffle0(g));
    expect(g.game!.result).toMatchObject({ winners: [0, 1] });
  });

  it('if one Player is left at any point, they win at once', () => {
    let g = lastMan({ [sq(0, 0)]: ['rook', 0], [sq(0, 5)]: ['queen', 1] }, { round: 1 + 1 });
    g = act(g, moveBy(0, sq(0, 0), sq(0, 5)));
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'mode', winners: [0] });
    expect(g.game!.scores).toEqual([0, 0]);
  });
});

/** Seat 1's king shuffle, as a step to pass to `act`. */
function shuffle1Move(g: GameState) {
  const at = g.game!.pieces[sq(7, 7)] ? sq(7, 7) : sq(7, 6);
  return moveBy(1, at, at === sq(7, 7) ? sq(7, 6) : sq(7, 7));
}
/** Seat 0 shuffles the rook in its corner, leaving its king where it is. */
function rookShuffle(g: GameState) {
  const at = g.game!.pieces[sq(0, 0)] ? sq(0, 0) : sq(0, 1);
  return act(g, moveBy(0, at, at === sq(0, 0) ? sq(0, 1) : sq(0, 0)));
}
