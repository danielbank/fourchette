import { describe, expect, it } from 'vitest';
import {
  applyAction,
  autoDeployment,
  AWAY_GRACE,
  createBoard,
  expire,
  legalMoves,
  nextDeadline,
  presence,
  viewFor,
  type Action,
  type GameState,
  type Settings,
} from './index.ts';
import { lobby, position, sq, started, type Placed } from './testing.ts';

const at = (now: number, g: GameState, actor: string, action: Action) =>
  applyAction(g, actor, action, now).state;
const does = (g: GameState, actor: string, action: Action) => at(0, g, actor, action);
const owned = (g: GameState, seat: number) =>
  Object.values(g.game!.pieces).filter((p) => p.owner === seat).length;
/** The Player whose turn it is makes the first legal move they have. */
function plays(g: GameState, now = 0): GameState {
  const { from, to, target, zig, promote } = legalMoves(g)[0]!;
  const mover = g.game!.seats[g.game!.turn]!;
  return at(now, g, mover, { type: 'move', from, to, target, zig, promote });
}
const kings: Placed = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1], [sq(3, 1)]: ['pawn', 0] };
const scored = (g: GameState, scores: number[]): GameState => ({
  ...g,
  game: { ...g.game!, scores },
});

describe('Resigning', () => {
  it('on your own turn: Eliminated, pieces removed, score kept, and play passes on', () => {
    const g = does(scored(started(3), [2, 1, 0]), 'p0', { type: 'resign' });
    expect(g.phase).toBe('play');
    expect(g.game!.eliminated).toEqual([true, false, false]);
    expect(g.game!.outOrder).toEqual([0]);
    expect(owned(g, 0)).toBe(0);
    expect(g.game!.scores).toEqual([2, 1, 0]);
    expect(g.game!.turn).toBe(1);
  });

  it('on another Player’s turn: the same, and the turn stays where it is', () => {
    const g = does(scored(started(3), [2, 1, 0]), 'p2', { type: 'resign' });
    expect(g.game!.eliminated).toEqual([false, false, true]);
    expect(owned(g, 2)).toBe(0);
    expect(g.game!.scores).toEqual([2, 1, 0]);
    expect(g.game!.turn).toBe(0);
    expect(legalMoves(g).length).toBeGreaterThan(0);
  });

  it('with two Players it ends the game, and the scores decide it', () => {
    const g = does(scored(position(2, kings), [3, 1]), 'p1', { type: 'resign' });
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'lastPlayer', winners: [0] });
    // A Player who resigns keeps their score and can still win on it.
    const ahead = does(scored(position(2, kings), [0, 9]), 'p1', { type: 'resign' });
    expect(ahead.game!.result!.winners).toEqual([1]);
  });

  it('in Classic Chess it is the same as being mated', () => {
    const g = does(position(2, kings, {}, { mode: 'classicChess' }), 'p0', { type: 'resign' });
    expect(g.phase).toBe('ended');
    expect(g.game!.eliminated).toEqual([true, false]);
    expect(owned(g, 0)).toBe(0);
    expect(g.game!.result!.winners).toEqual([1]);
  });

  it('is refused from a Player who is out, from a device not playing, and outside a game', () => {
    const g = does(started(3), 'p2', { type: 'resign' });
    expect(() => does(g, 'p2', { type: 'resign' })).toThrow('You are already out');
    expect(() => does(g, 'nobody', { type: 'resign' })).toThrow('You are not in this game');
    expect(() => does(lobby(2), 'p0', { type: 'resign' })).toThrow('There is no game');
    const over = does(position(2, kings), 'p1', { type: 'resign' });
    expect(() => does(over, 'p0', { type: 'resign' })).toThrow('There is no game');
  });

  it('during the Draft: the others go on without them', () => {
    let g = does(lobby(3), 'p0', { type: 'start' });
    const [a, b, c] = g.game!.seats as [string, string, string];
    g = does(g, a, { type: 'resign' });
    expect(g.phase).toBe('draft');
    expect(g.game!.eliminated).toEqual([true, false, false]);
    expect(() => does(g, a, { type: 'ready', ready: false })).toThrow('You are out');
    expect(() => does(g, a, { type: 'draft', force: { pawn: 1 } })).toThrow('You are out');
    for (const p of [b, c]) {
      g = does(g, p, { type: 'draft', force: { king: 1, pawn: 2 } });
      g = does(g, p, { type: 'ready', ready: true });
    }
    expect(g.phase).toBe('deploy');
    expect(g.game!.deploy.ready).toEqual([true, false, false]);
    expect(() => does(g, a, { type: 'ready', ready: false })).toThrow('You are out');
    g = expire({ ...g, game: { ...g.game!, deploy: { ...g.game!.deploy, deadline: 5 } } }, 5).state;
    expect(g.phase).toBe('play');
    expect(owned(g, 0)).toBe(0);
    expect(owned(g, 1)).toBe(3);
    // Play never comes to the seat that left, even if it was drawn to move first.
    expect(g.game!.turn).not.toBe(0);
    for (let i = 0; i < 6; i++) {
      g = plays(g);
      expect(g.game!.turn).not.toBe(0);
    }
  });

  it('during the Draft, the last Player to be waited on leaving opens the Deployment', () => {
    let g = does(lobby(3), 'p0', { type: 'start' });
    const [a, b, c] = g.game!.seats as [string, string, string];
    for (const p of [b, c]) {
      g = does(g, p, { type: 'draft', force: { king: 1 } });
      g = does(g, p, { type: 'ready', ready: true });
    }
    g = does(g, a, { type: 'resign' });
    expect(g.phase).toBe('deploy');
    expect(g.game!.deploy.ready).toEqual([true, false, false]);
  });

  it('during the Draft with two Players it ends the game', () => {
    let g = does(lobby(2), 'p0', { type: 'start' });
    g = does(g, 'p1', { type: 'resign' });
    expect(g.phase).toBe('ended');
    expect(g.game!.result).toMatchObject({ reason: 'lastPlayer' });
  });
});

describe('Removal by the host', () => {
  it('has the same effect as that Player resigning', () => {
    const g = scored(started(3), [2, 1, 4]);
    const removed = does(g, 'p0', { type: 'remove', player: 'p2' });
    expect(removed).toEqual(does(g, 'p2', { type: 'resign' }));
    expect(removed.game!.scores).toEqual([2, 1, 4]);
  });

  it('is the host’s alone, and only of a Player in the game', () => {
    const g = started(3);
    expect(() => does(g, 'p1', { type: 'remove', player: 'p2' })).toThrow('Only the host');
    expect(() => does(g, 'p0', { type: 'remove', player: 'nobody' })).toThrow('not in this game');
  });
});

describe('Three turns in a row played for a Player', () => {
  const fixed: Partial<Settings> = { mode: 'bodyCount', clock: { kind: 'fixed', ms: 30_000 } };
  /** Seat 0 lets the Fixed Clock move for it; the other two move themselves, at once. */
  function idleRound(g: GameState): GameState {
    g = expire(g, nextDeadline(g)!).state;
    const now = g.game!.turnStarted!;
    return plays(plays(g, now), now);
  }
  const begun = (): GameState => ({
    ...started(3, fixed),
    game: { ...started(3, fixed).game!, turnStarted: 0, scores: [5, 0, 0] },
  });

  it('removes them as if they had resigned, once the third has been played', () => {
    let g = idleRound(begun());
    expect(g.game!.autoPlayed).toEqual([1, 0, 0]);
    g = idleRound(g);
    expect(g.game!.autoPlayed[0]).toBe(2);
    expect(g.game!.eliminated[0]).toBe(false);
    g = expire(g, nextDeadline(g)!).state;
    expect(g.game!.plies).toBe(7);
    expect(g.game!.eliminated).toEqual([true, false, false]);
    expect(owned(g, 0)).toBe(0);
    // Whatever the moves made for them took, they keep.
    expect(g.game!.scores[0]).toBeGreaterThanOrEqual(5);
    expect(g.game!.turn).toBe(1);
  });

  it('starts counting again when the Player makes a move themselves', () => {
    let g = idleRound(idleRound(begun()));
    g = plays(g, g.game!.turnStarted!);
    expect(g.game!.autoPlayed[0]).toBe(0);
    g = plays(plays(g, g.game!.turnStarted!), g.game!.turnStarted!);
    g = idleRound(idleRound(g));
    expect(g.game!.eliminated[0]).toBe(false);
  });
});

describe('A Player whose device is away', () => {
  const gone = (g: GameState, player: string, now: number) => presence(g, player, false, now).state;
  const back = (g: GameState, player: string, now: number) => presence(g, player, true, now).state;
  const playing = (players = 3, settings: Partial<Settings> = {}): GameState => {
    const g = started(players, settings);
    return { ...g, game: { ...g.game!, turnStarted: 1000 } };
  };

  it('is marked away for everyone to see, and back when they return', () => {
    const g = gone(playing(), 'p1', 5000);
    expect(viewFor(g, 'p0').players.map((p) => p.away)).toEqual([null, 5000, null]);
    expect(viewFor(back(g, 'p1', 6000), 'p0').players.map((p) => p.away)).toEqual([
      null,
      null,
      null,
    ]);
    // A device that never joined coming and going changes nothing.
    expect(gone(g, 'nobody', 7000)).toEqual(g);
  });

  it('with no Clock gets 60 seconds on their turn, then a random legal move', () => {
    expect(AWAY_GRACE).toBe(60_000);
    // Away before the turn began: the 60 seconds run from the start of the turn.
    const early = gone({ ...playing(), game: { ...playing().game!, turnStarted: 9000 } }, 'p0', 1);
    expect(nextDeadline(early)).toBe(69_000);
    // Away during the turn: from when they went.
    const g = gone(playing(), 'p0', 5000);
    expect(nextDeadline(g)).toBe(65_000);
    expect(expire(g, 64_999).state).toEqual(g);
    const played = expire(g, 65_000).state;
    expect(played.game!.plies).toBe(1);
    expect(played.game!.turn).toBe(1);
    expect(played.game!.autoPlayed).toEqual([1, 0, 0]);
    expect(played.game!.turnStarted).toBe(65_000);
    // The next Player is here, and has all the time they want.
    expect(nextDeadline(played)).toBeNull();
  });

  it('is not hurried while it is somebody else’s turn', () => {
    expect(nextDeadline(gone(playing(), 'p1', 5000))).toBeNull();
  });

  it('regains control at once on returning', () => {
    let g = back(gone(playing(), 'p0', 5000), 'p0', 30_000);
    expect(nextDeadline(g)).toBeNull();
    g = plays(g, 200_000);
    expect(g.game!.plies).toBe(1);
    expect(g.game!.autoPlayed[0]).toBe(0);
  });

  it('is removed after three turns in a row played for them', () => {
    let g = gone(playing(), 'p0', 5000);
    for (let round = 0; round < 2; round++) {
      g = expire(g, nextDeadline(g)!).state;
      const now = g.game!.turnStarted!;
      g = plays(plays(g, now), now);
    }
    expect(g.game!.eliminated[0]).toBe(false);
    g = expire(g, nextDeadline(g)!).state;
    expect(g.game!.eliminated[0]).toBe(true);
    expect(owned(g, 0)).toBe(0);
  });

  it('with a Clock set, the Clock runs as normal and nothing more', () => {
    const bank: Partial<Settings> = { clock: { kind: 'bank', ms: 300_000 } };
    const g = gone(
      {
        ...playing(3, bank),
        game: { ...playing(3, bank).game!, banks: [300_000, 300_000, 300_000] },
      },
      'p0',
      5000,
    );
    expect(nextDeadline(g)).toBe(301_000);
    const fixed = gone(playing(3, { clock: { kind: 'fixed', ms: 15_000 } }), 'p0', 5000);
    expect(nextDeadline(fixed)).toBe(16_000);
  });

  describe('during the Draft', () => {
    function drafting(): { g: GameState; seats: [string, string, string] } {
      const g = at(0, lobby(3), 'p0', { type: 'start' });
      return { g, seats: g.game!.seats as [string, string, string] };
    }
    const readies = (g: GameState, player: string, now: number) =>
      at(now, at(now, g, player, { type: 'draft', force: { king: 1, pawn: 2 } }), player, {
        type: 'ready',
        ready: true,
      });

    it('gets 60 seconds once everyone else is Ready, then the Setup Timer’s fallback', () => {
      const { g: open, seats } = drafting();
      let g = gone(open, seats[2], 1000);
      expect(nextDeadline(g)).toBeNull();
      g = readies(g, seats[0], 2000);
      expect(nextDeadline(g)).toBeNull();
      g = readies(g, seats[1], 7000);
      expect(nextDeadline(g)).toBe(67_000);
      g = expire(g, 67_000).state;
      expect(g.phase).toBe('deploy');
      expect(g.game!.draft.forces[2]!.pawn).toBeGreaterThan(0);
      expect(g.game!.draft.ready).toEqual([true, true, true]);
      expect(g.game!.draft.forces[0]).toMatchObject({ pawn: 2, king: 1 });
    });

    it('the 60 seconds start when they go, if everyone else was Ready already', () => {
      const { g: open, seats } = drafting();
      const g = gone(readies(readies(open, seats[0], 2000), seats[1], 3000), seats[2], 9000);
      expect(nextDeadline(g)).toBe(69_000);
    });

    it('is not hurried once back, or once somebody here is not Ready again', () => {
      const { g: open, seats } = drafting();
      const waiting = readies(readies(gone(open, seats[2], 1000), seats[0], 2000), seats[1], 3000);
      expect(nextDeadline(back(waiting, seats[2], 9000))).toBeNull();
      const reopened = at(9000, waiting, seats[0], { type: 'ready', ready: false });
      expect(nextDeadline(reopened)).toBeNull();
      // Ready again: a fresh 60 seconds.
      expect(nextDeadline(at(20_000, reopened, seats[0], { type: 'ready', ready: true }))).toBe(
        80_000,
      );
    });

    it('never outlasts a Setup Timer that ends sooner', () => {
      const g = at(0, lobby(3, { setupTimer: 30_000 }), 'p0', { type: 'start' });
      const seats = g.game!.seats as [string, string, string];
      const waiting = readies(readies(gone(g, seats[2], 1000), seats[0], 2000), seats[1], 3000);
      expect(nextDeadline(waiting)).toBe(30_000);
    });
  });

  it('during the Deployment gets 60 seconds once everyone else is Ready, then is placed', () => {
    let g = at(0, lobby(2), 'p0', { type: 'start' });
    const seats = g.game!.seats as [string, string];
    for (const p of seats) {
      g = at(0, g, p, { type: 'draft', force: { king: 1, pawn: 2 } });
      g = at(0, g, p, { type: 'ready', ready: true });
    }
    g = gone(g, seats[1], 4000);
    expect(nextDeadline(g)).toBeNull();
    const cells = autoDeployment(createBoard(2), 0, g.game!.draft.forces[0]!);
    g = at(4500, g, seats[0], { type: 'deploy', cells });
    g = at(4500, g, seats[0], { type: 'ready', ready: true });
    expect(nextDeadline(g)).toBe(64_500);
    g = expire(g, 64_500).state;
    expect(g.phase).toBe('play');
    expect(owned(g, 0)).toBe(3);
    expect(owned(g, 1)).toBe(3);
    expect(g.game!.turnStarted).toBe(64_500);
  });
});

describe('Rejoining from another device by name', () => {
  const away = (g: GameState, player: string) => presence(g, player, false, 1000).state;

  it('hands the seat to the new device at once, and the old one no longer plays', () => {
    let g = does(away(started(3), 'p0'), 'tablet', { type: 'rejoin', name: 'P0' });
    expect(g.players[0]).toMatchObject({ id: 'tablet', name: 'P0', away: null });
    expect(g.game!.seats).toEqual(['tablet', 'p1', 'p2']);
    // P0 was the host, and still is.
    expect(g.hostId).toBe('tablet');
    expect(nextDeadline(g)).toBeNull();
    expect(viewFor(g, 'tablet').game!.yourSeat).toBe(0);
    expect(viewFor(g, 'p0').game!.yourSeat).toBeNull();
    const { from, to, target, zig } = legalMoves(g)[0]!;
    expect(() => does(g, 'p0', { type: 'move', from, to, target, zig })).toThrow(
      'It is not your turn',
    );
    g = does(g, 'tablet', { type: 'move', from, to, target, zig });
    expect(g.game!.plies).toBe(1);
  });

  it('works in the lobby too, whatever the case of the name', () => {
    const g = does(away(lobby(2), 'p1'), 'tablet', { type: 'rejoin', name: 'p1' });
    expect(g.players.map((p) => p.id)).toEqual(['p0', 'tablet']);
  });

  it('is refused for a Player who is still here, a name nobody has, and a device already playing', () => {
    const g = away(started(3), 'p0');
    expect(() => does(g, 'tablet', { type: 'rejoin', name: 'P1' })).toThrow('P1 is still here');
    expect(() => does(g, 'tablet', { type: 'rejoin', name: 'Zed' })).toThrow('No Player');
    expect(() => does(g, 'p1', { type: 'rejoin', name: 'P0' })).toThrow('already playing');
  });
});

describe('What an Eliminated Player is shown', () => {
  it('the whole board and the scores, and never another Player’s pawn Targets', () => {
    let g = started(3);
    const pawnMove = legalMoves(g).find((m) => m.target !== undefined)!;
    const { from, to, target, zig } = pawnMove;
    g = does(g, 'p0', { type: 'move', from, to, target, zig });
    expect(g.game!.pieces[to]!.target).toBe(target);
    g = does(g, 'p2', { type: 'resign' });

    const seen = viewFor(g, 'p2').game!;
    expect(seen.eliminated[2]).toBe(true);
    expect(Object.keys(seen.pieces)).toEqual(Object.keys(g.game!.pieces));
    expect(seen.scores).toEqual(g.game!.scores);
    expect(seen.pieces[to]).toMatchObject({ type: 'pawn', owner: 0 });
    expect(Object.values(seen.pieces).some((p) => 'target' in p)).toBe(false);
    expect(seen.moves).toEqual([]);
    // Its owner still sees it, and so does nobody else: not even a device that is only watching.
    expect(viewFor(g, 'p0').game!.pieces[to]!.target).toBe(target);
    expect(Object.values(viewFor(g, 'nobody').game!.pieces).some((p) => 'target' in p)).toBe(false);
  });
});
