/** One whole game played headless by random bots, with the invariants checked at every step. */
import {
  applyAction,
  COLOURS,
  newGame,
  SUDDEN_DEATH_ROUNDS,
  viewFor,
  type Action,
  type GameState,
  type ModeId,
  type PlayerId,
  type Result,
} from '../rules/index.ts';
import { randomArrangement, randomForce, randomMove, seeded } from './bots.ts';
import { broken } from './invariants.ts';

export interface GameSpec {
  mode: ModeId;
  players: number;
  /** Seeds the game's own draws and the bots' choices: the same seed plays the same game. */
  seed: number;
  /** How many plies a game may take before it is judged not to end. */
  maxPlies?: number;
  /** The rules to play by; the real ones, unless a test swaps them. */
  apply?: typeof applyAction;
}

export interface Outcome {
  mode: ModeId;
  players: number;
  seed: number;
  /** How the game ended, or null if it did not. */
  reason: Result['reason'] | null;
  plies: number;
  rounds: number;
  /** How many Players were out before anybody had moved. */
  outAtStart: number;
  /** Everything that went wrong: a crash, a game that did not end, a broken invariant. */
  problems: string[];
}

/**
 * A Mode with no Round limit is given this many plies. Random play strips a board bare long
 * before that, so a game still going has stopped making progress.
 */
export const UNLIMITED_PLIES = 20_000;

class Stopped extends Error {}

export function playGame({
  mode,
  players,
  seed,
  maxPlies,
  apply = applyAction,
}: GameSpec): Outcome {
  const rand = seeded(seed);
  const problems: string[] = [];
  let outAtStart = 0;
  let state: GameState = newGame({ mode }, seed);
  const limit = state.settings.roundLimit;
  const cap =
    maxPlies ?? (limit === null ? UNLIMITED_PLIES : (limit + SUDDEN_DEATH_ROUNDS + 1) * players);

  /** One action through the rules; the game stops at the first thing that goes wrong. */
  function step(actor: PlayerId, action: Action): void {
    let next: GameState;
    try {
      next = apply(state, actor, action).state;
    } catch (err) {
      problems.push(`crashed on ${action.type}: ${err instanceof Error ? err.message : err}`);
      throw new Stopped();
    }
    problems.push(...broken(state, next));
    state = next;
    if (problems.length > 0) throw new Stopped();
  }

  try {
    const ids = Array.from({ length: players }, (_, i) => `bot${i}`);
    ids.forEach((id, i) => step(id, { type: 'join', name: `Bot ${i}`, colour: COLOURS[i]! }));
    step(ids[0]!, { type: 'start' });
    for (const id of state.game!.seats) {
      step(id, { type: 'draft', force: randomForce(rand, viewFor(state, id)) });
      step(id, { type: 'ready', ready: true });
    }
    for (const id of state.game!.seats) {
      step(id, { type: 'deploy', cells: randomArrangement(rand, viewFor(state, id)) });
      step(id, { type: 'ready', ready: true });
    }
    outAtStart = state.game!.outOrder.length;
    while (state.phase === 'play') {
      if (state.game!.plies >= cap) {
        problems.push(`the game did not end within ${cap} plies`);
        break;
      }
      const mover = state.game!.seats[state.game!.turn]!;
      step(mover, randomMove(rand, viewFor(state, mover)));
    }
  } catch (err) {
    // A bot that cannot act on a view the rules gave it is a crash as well.
    if (!(err instanceof Stopped))
      problems.push(`crashed in a bot: ${err instanceof Error ? err.message : err}`);
  }

  return {
    mode,
    players,
    seed,
    reason: state.phase === 'ended' ? (state.game?.result?.reason ?? null) : null,
    plies: state.game?.plies ?? 0,
    rounds: state.game?.round ?? 0,
    outAtStart,
    problems,
  };
}
