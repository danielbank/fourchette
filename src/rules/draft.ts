/** The Draft: every Player privately spends the Budget on a Force, then all are revealed. */
import type { Board, Seat } from './board.ts';
import { createBoard } from './boards.ts';
import { PIECE_TYPES } from './costs.ts';
import { RuleError } from './errors.ts';
import { kingMaximum, kingMinimum } from './modes.ts';
import type { Draft, Force, Game, GameState, PlayerId } from './types.ts';

/** The Budget when the table has not set one. */
export const defaultBudget = (players: number): number => (players >= 5 ? 18 : 30);

export const emptyForce = (): Force =>
  Object.fromEntries(PIECE_TYPES.map((type) => [type, 0])) as Force;

export const forceSize = (force: Force): number =>
  PIECE_TYPES.reduce((sum, type) => sum + force[type], 0);

export const forceCost = (board: Pick<Board, 'costs'>, force: Force): number =>
  PIECE_TYPES.reduce((sum, type) => sum + force[type] * board.costs[type], 0);

/** The most pieces a Force may hold: one for each cell of the home. */
export const forceCap = (board: Board, seat: Seat): number => board.homeCells(seat).length;

export function openDraft(g: GameState, seats: PlayerId[]): Draft {
  return {
    budget: g.settings.budget ?? defaultBudget(seats.length),
    forces: seats.map(emptyForce),
    ready: seats.map(() => false),
    deadline: null,
  };
}

function drafting(g: GameState, actor: PlayerId): { game: Game; seat: Seat } {
  const { game } = g;
  if (g.phase !== 'draft' || !game) throw new RuleError('The Draft is not open');
  const seat = game.seats.indexOf(actor);
  if (seat === -1) throw new RuleError('You are not in this game');
  if (game.eliminated[seat]) throw new RuleError('You are out of the game');
  return { game, seat };
}

/** The Force a Player asks for, checked: whole pieces of the six kinds and nothing else. */
function asForce(asked: unknown): Force {
  if (typeof asked !== 'object' || asked === null) throw new RuleError('That is not a Force');
  const known: readonly string[] = PIECE_TYPES;
  if (Object.keys(asked).some((key) => !known.includes(key)))
    throw new RuleError('There is no such piece');
  const force = emptyForce();
  for (const type of PIECE_TYPES) {
    const count: unknown = (asked as Record<string, unknown>)[type] ?? 0;
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0)
      throw new RuleError('A Force is made of whole pieces');
    force[type] = count;
  }
  return force;
}

/** A Player sets their whole Force. It must fit the Budget and the home. */
export function draft(g: GameState, actor: PlayerId, asked: unknown): void {
  const { game, seat } = drafting(g, actor);
  if (game.draft.ready[seat]) throw new RuleError('Un-Ready to change your Force');
  const force = asForce(asked);
  const board = createBoard(game.seats.length);
  const cost = forceCost(board, force);
  if (cost > game.draft.budget)
    throw new RuleError(`That costs ${cost}, and the Budget is ${game.draft.budget}`);
  const cap = forceCap(board, seat);
  if (forceSize(force) > cap) throw new RuleError(`A Force holds ${cap} pieces at most`);
  const kings = kingMaximum(g.settings);
  if (kings !== null && force.king > kings)
    throw new RuleError(`A Force holds ${kings} ${kings === 1 ? 'king' : 'kings'} at most`);
  game.draft.forces[seat] = force;
}

/** Why a seat's Force cannot be locked yet, or null if it can. */
export function draftBlocked(g: GameState, seat: Seat): string | null {
  const force = g.game?.draft.forces[seat];
  if (!force || forceSize(force) === 0) return 'Draft at least one piece before you are Ready';
  const kings = kingMinimum(g.settings);
  if (force.king < kings)
    return `Draft at least ${kings} ${kings === 1 ? 'king' : 'kings'} before you are Ready`;
  return null;
}

/**
 * The Setup Timer has run out. A Force that could be locked is locked as it stands; any other
 * becomes the required pieces plus pawns, up to the Budget and the Force Cap. The Deployment opens.
 */
export function draftTimeUp(g: GameState): void {
  const { game } = g;
  if (g.phase !== 'draft' || !game) return;
  const board = createBoard(game.seats.length);
  game.seats.forEach((_, seat) => {
    if (!game.draft.ready[seat] && draftBlocked(g, seat) !== null) {
      const force = emptyForce();
      force.king = kingMinimum(g.settings);
      const spare = game.draft.budget - forceCost(board, force);
      const room = forceCap(board, seat) - forceSize(force);
      force.pawn = Math.max(0, Math.min(Math.floor(spare / board.costs.pawn), room));
      game.draft.forces[seat] = force;
    }
    game.draft.ready[seat] = true;
  });
  g.phase = 'deploy';
}

/** Ready locks a Force; un-Ready opens it again, until the last Player readies. */
export function ready(g: GameState, actor: PlayerId, on: boolean): void {
  const { game, seat } = drafting(g, actor);
  const blocked = on ? draftBlocked(g, seat) : null;
  if (blocked) throw new RuleError(blocked);
  game.draft.ready[seat] = on === true;
  if (!game.draft.ready.every(Boolean)) return;

  // Every Force is revealed together, and the Deployment opens.
  g.phase = 'deploy';
}
