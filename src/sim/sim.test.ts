import { describe, expect, it } from 'vitest';
import { MODES, viewFor, type GameState, type ModeId } from '../rules/index.ts';
import { position, sq, started } from '../rules/testing.ts';
import { broken, leaks } from './invariants.ts';
import { playGame } from './play.ts';
import { report, runAll, COUNTS } from './run.ts';

const modes = Object.keys(MODES) as ModeId[];

describe('A simulated game', () => {
  it.each(modes.flatMap((mode) => COUNTS.map((players) => [mode, players] as const)))(
    '%s with %i Players is drafted, deployed and played to its end by random bots',
    (mode, players) => {
      const outcome = playGame({ mode, players, seed: 7 });
      expect(outcome.problems).toEqual([]);
      expect(outcome.reason).not.toBeNull();
      expect(outcome.plies).toBeGreaterThan(0);
    },
    30_000,
  );

  it('is the same game again from the same seed, and another from another', () => {
    const one = playGame({ mode: 'kingOfTheHill', players: 4, seed: 3 });
    expect(playGame({ mode: 'kingOfTheHill', players: 4, seed: 3 })).toEqual(one);
    const others = [4, 5, 6].map((seed) => playGame({ mode: 'kingOfTheHill', players: 4, seed }));
    expect(others.some((o) => o.plies !== one.plies || o.reason !== one.reason)).toBe(true);
  });

  it('counts a Player who is out before anybody has moved, which is the rules’ doing', () => {
    // Classic Chess, three Players, seed 425: the first to move is mated as their turn starts.
    const outcome = playGame({ mode: 'classicChess', players: 3, seed: 425 });
    expect(outcome.outAtStart).toBe(1);
    expect(outcome.problems).toEqual([]);
    expect(report([outcome])).toContain(
      'Classic Chess: a Player was out before anybody moved in 1 games',
    );
  });

  it('that does not end is a failure', () => {
    const outcome = playGame({ mode: 'bodyCount', players: 2, seed: 1, maxPlies: 3 });
    expect(outcome.reason).toBeNull();
    expect(outcome.problems).toEqual(['the game did not end within 3 plies']);
  });

  it('that crashes is a failure, with what was thrown', () => {
    const outcome = playGame({
      mode: 'bodyCount',
      players: 2,
      seed: 1,
      apply: () => {
        throw new Error('boom');
      },
    });
    expect(outcome.problems).toEqual(['crashed on join: boom']);
  });
});

describe('The invariants', () => {
  const pawn = { type: 'pawn', owner: 0 } as const;
  const kings = { [sq(0, 0)]: ['king', 0], [sq(7, 7)]: ['king', 1] } as const;
  const withGame = (g: GameState, game: Partial<NonNullable<GameState['game']>>): GameState => ({
    ...g,
    game: { ...g.game!, ...game },
  });

  it('hold for a game as the rules leave it', () => {
    const g = started(4);
    expect(broken(g, g)).toEqual([]);
  });

  it('a piece on a missing cell', () => {
    const g = position(2, kings);
    const off = withGame(g, { pieces: { ...g.game!.pieces, '9,9': pawn } });
    expect(broken(g, off)).toContain('a piece is on 9,9, which is not a cell of the board');
  });

  it('two pieces on a cell: a piece that appears, or two arrangements claiming one cell', () => {
    const g = position(2, kings);
    const more = withGame(g, { pieces: { ...g.game!.pieces, [sq(3, 3)]: pawn } });
    expect(broken(g, more)).toContain('seat 0 has more pieces than before: 2, from 1');

    const deploying: GameState = { ...started(2), phase: 'deploy' };
    const cell = Object.keys(deploying.game!.deploy.placed[0]!)[0]!;
    const shared = withGame(deploying, {
      pieces: {},
      deploy: {
        ...deploying.game!.deploy,
        placed: [deploying.game!.deploy.placed[0]!, { [cell]: 'pawn' }],
      },
    });
    expect(broken(deploying, shared)).toContain(`two arrangements place a piece on ${cell}`);
  });

  it('pieces lost as the Deployment is revealed', () => {
    const deploying: GameState = { ...started(2), phase: 'deploy' };
    const revealed = started(2);
    expect(broken(deploying, revealed)).toEqual([]);
    const [lost] = Object.keys(revealed.game!.pieces);
    const pieces = { ...revealed.game!.pieces };
    delete pieces[lost!];
    expect(broken(deploying, withGame(revealed, { pieces }))).toContain(
      'the board holds 31 pieces as play begins, but 32 were drafted',
    );
  });

  it('a score that decreases', () => {
    const g = withGame(position(2, kings), { scores: [3, 1] });
    expect(broken(g, withGame(g, { scores: [2, 1] }))).toContain(
      'seat 0’s score went down, from 3 to 2',
    );
    expect(broken(g, withGame(g, { scores: [3, 4] }))).toEqual([]);
  });

  it('a turn given to a Player who is out, or pieces left to one', () => {
    const g = position(3, { '-3,6': ['king', 0], '6,-3': ['king', 1], '-3,-3': ['king', 2] });
    const out = withGame(g, { eliminated: [true, false, false] });
    const problems = broken(g, out);
    expect(problems).toContain('it is seat 0’s turn, and they are Eliminated');
    expect(problems).toContain('seat 0 is Eliminated and still has pieces');
  });

  describe('hidden information in another Player’s view', () => {
    it('is not there in views as the rules make them', () => {
      const g = started(3);
      for (const viewer of ['p0', 'p1', 'p2', 'watcher']) {
        expect(leaks(viewFor(g, viewer), g.game!.seats.indexOf(viewer))).toEqual([]);
      }
    });

    it('a pawn’s Target', () => {
      const g = started(2);
      const view = viewFor(g, 'p1');
      const cell = Object.keys(view.game!.pieces).find(
        (c) => view.game!.pieces[c]!.owner === 0 && view.game!.pieces[c]!.type === 'pawn',
      )!;
      view.game!.pieces[cell] = { ...view.game!.pieces[cell]!, target: 1 };
      expect(leaks(view, 1)).toEqual([`seat 1 is shown the Target of seat 0’s pawn on ${cell}`]);
      // Once the game has ended every Target is shown.
      expect(leaks({ ...view, phase: 'ended' }, 1)).toEqual([]);
    });

    it('a Force before the Draft ends, and an arrangement before the Deployment does', () => {
      const g = started(2);
      const own = viewFor({ ...g, phase: 'draft' }, 'p1');
      expect(leaks(own, 1)).toEqual([]);
      const forces = g.game!.draft.forces;
      const told = { ...own, game: { ...own.game!, draft: { ...own.game!.draft, forces } } };
      expect(leaks(told, 1)).toEqual(['seat 1 is shown seat 0’s Force during the Draft']);

      const placing = viewFor({ ...g, phase: 'deploy', game: { ...g.game!, pieces: {} } }, 'p1');
      expect(leaks(placing, 1)).toEqual([]);
      const placed = g.game!.deploy.placed;
      const shown = {
        ...placing,
        game: { ...placing.game!, deploy: { ...placing.game!.deploy, placed } },
      };
      expect(leaks(shown, 1)).toEqual([
        'seat 1 is shown seat 0’s arrangement during the Deployment',
      ]);
    });

    it('legal moves on somebody else’s turn', () => {
      const g = started(2);
      const view = viewFor(g, 'p1');
      view.game!.moves = viewFor(g, 'p0').game!.moves;
      expect(leaks(view, 1)).toEqual(['seat 1 is shown moves on seat 0’s turn']);
    });
  });
});

describe('A run', () => {
  const outcomes = runAll({ games: 2, seed: 11, modes: ['bodyCount', 'classicChess'] });

  it('plays every Mode asked for at every player count', () => {
    expect(outcomes).toHaveLength(2 * COUNTS.length * 2);
    expect(COUNTS).toEqual([2, 3, 4, 5, 6]);
    expect(new Set(outcomes.map((o) => `${o.mode}:${o.players}`)).size).toBe(2 * COUNTS.length);
    expect(outcomes.flatMap((o) => o.problems)).toEqual([]);
  });

  it('reports the share of games ending in Stalemate for each Mode', () => {
    const text = report(outcomes);
    const stale = outcomes.filter((o) => o.mode === 'bodyCount' && o.reason === 'stalemate').length;
    expect(text).toMatch(new RegExp(`Body Count\\s+10\\s+${stale * 10}%`));
    expect(text).toMatch(/Classic Chess\s+10\s+\d+%/);
    expect(text).toContain('No problems found');
  });

  it('lists every problem, with the seed that replays it', () => {
    const bad = [{ ...outcomes[0]!, problems: ['seat 0’s score went down, from 3 to 2'] }];
    const text = report(bad);
    expect(text).toContain('1 game had problems');
    expect(text).toContain(
      `${bad[0]!.mode}, ${bad[0]!.players} Players, seed ${bad[0]!.seed}: seat 0’s score went down, from 3 to 2`,
    );
  });
});
