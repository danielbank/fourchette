/**
 * Time. The engine never reads a clock: every action says when it happened, and whatever
 * came due before then is carried out first. The server only has to wake up at the next
 * deadline and say what time it is.
 */
import { deployTimeUp } from './deploy.ts';
import { draftTimeUp } from './draft.ts';
import { autoMove, beginPlay, forfeitTurn } from './play.ts';
import { AWAY_GRACE, type GameState } from './types.ts';

/** When something next happens by itself, or null if nothing is running. */
export function nextDeadline(g: GameState): number | null {
  const { game } = g;
  if (!game) return null;
  if (g.phase === 'draft') return sooner(game.draft.deadline, graceEnd(game.setupGrace));
  if (g.phase === 'deploy') return sooner(game.deploy.deadline, graceEnd(game.setupGrace));
  if (g.phase !== 'play' || game.turnStarted === null) return null;
  const { clock } = g.settings;
  if (clock.kind === 'fixed') return game.turnStarted + clock.ms;
  if (clock.kind === 'bank') return game.turnStarted + (game.banks?.[game.turn] ?? 0);
  // With no Clock, only a Player whose device is away is hurried: from when their turn began,
  // or from when they went if that was later.
  const away = g.players.find((p) => p.id === game.seats[game.turn])?.away ?? null;
  return away === null ? null : graceEnd(Math.max(game.turnStarted, away));
}

const graceEnd = (since: number | null) => (since === null ? null : since + AWAY_GRACE);

function sooner(a: number | null, b: number | null): number | null {
  if (a === null || b === null) return a ?? b;
  return Math.min(a, b);
}

/** In the Draft and the Deployment: whether everyone still to ready is away. */
function waitingOnAway(g: GameState): boolean {
  const { game } = g;
  if (!game || (g.phase !== 'draft' && g.phase !== 'deploy')) return false;
  const ready = g.phase === 'draft' ? game.draft.ready : game.deploy.ready;
  const waitedOn = game.seats.filter((_, seat) => !ready[seat]);
  const here = (id: string) => g.players.find((p) => p.id === id)?.away === null;
  return waitedOn.length > 0 && !waitedOn.some(here);
}

/** Where the game stands, to tell afterwards whether a phase or a turn has begun. */
export interface Mark {
  phase: GameState['phase'];
  turn: string;
}

export function mark(g: GameState): Mark {
  const { game } = g;
  return { phase: g.phase, turn: game ? `${game.plies}:${game.turn}:${game.outOrder.length}` : '' };
}

/** Starts the timer of a phase that has just opened, and the Clock of a turn that has just begun. */
export function settle(g: GameState, before: Mark, at: number): void {
  const { game } = g;
  if (!game) return;
  const timer = g.settings.setupTimer;
  const opened = g.phase !== before.phase;
  if (opened && g.phase === 'draft') game.draft.deadline = timer === null ? null : at + timer;
  if (opened && g.phase === 'deploy') game.deploy.deadline = timer === null ? null : at + timer;
  if (g.phase === 'play' && (opened || mark(g).turn !== before.turn)) game.turnStarted = at;
  // Once everyone else is Ready, a Player who is away is waited for only so long.
  if (!waitingOnAway(g)) game.setupGrace = null;
  else if (opened || game.setupGrace === null) game.setupGrace = at;
}

/** The time a move took comes off its Player's bank. */
export function charge(g: GameState, now: number): void {
  const { game } = g;
  if (g.phase !== 'play' || !game?.banks || game.turnStarted === null) return;
  const left = (game.banks[game.turn] ?? 0) - (now - game.turnStarted);
  game.banks[game.turn] = Math.max(0, left);
}

/** Carries out everything that came due up to now, each at the moment it fell due. */
export function runDown(g: GameState, now: number): void {
  for (let due = nextDeadline(g); due !== null && due <= now; due = nextDeadline(g)) {
    const before = mark(g);
    timeUp(g);
    settle(g, before, due);
  }
}

function timeUp(g: GameState): void {
  const { game } = g;
  if (!game) return;
  if (g.phase === 'draft') return draftTimeUp(g);
  if (g.phase === 'deploy') {
    deployTimeUp(g);
    return beginPlay(g);
  }
  // An empty bank puts its Player out. A Fixed Clock, or the wait for a Player who is away,
  // moves for the Player, who stays in.
  if (g.settings.clock.kind !== 'bank') return autoMove(g);
  if (game.banks) game.banks[game.turn] = 0;
  forfeitTurn(g);
}
