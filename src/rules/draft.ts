/** The Draft: every Player privately spends the Budget on a Force, then all are revealed. */
import type { Board, Cell, CellId, PieceType, Seat } from './board.ts';
import { createBoard } from './boards.ts';
import { PIECE_TYPES } from './costs.ts';
import { RuleError } from './errors.ts';
import type { Piece } from './movement.ts';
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
  };
}

function drafting(g: GameState, actor: PlayerId): { game: Game; seat: Seat } {
  const { game } = g;
  if (g.phase !== 'draft' || !game) throw new RuleError('The Draft is not open');
  const seat = game.seats.indexOf(actor);
  if (seat === -1) throw new RuleError('You are not in this game');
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
  game.draft.forces[seat] = force;
}

/** Ready locks a Force; un-Ready opens it again, until the last Player readies. */
export function ready(g: GameState, actor: PlayerId, on: boolean): void {
  const { game, seat } = drafting(g, actor);
  if (on && forceSize(game.draft.forces[seat]!) === 0)
    throw new RuleError('Draft at least one piece before you are Ready');
  game.draft.ready[seat] = on === true;
  if (!game.draft.ready.every(Boolean)) return;

  // Every Force is revealed together, and play begins.
  const board = createBoard(game.seats.length);
  game.draft.forces.forEach((force, owner) => {
    Object.assign(game.pieces, placed(board, owner, force));
  });
  g.phase = 'play';
}

/** The cells of one row of a home, from its middle outward. */
function fromTheMiddle(cells: Cell[]): Cell[] {
  const mid = (axis: 'x' | 'y') => cells.reduce((sum, c) => sum + c[axis], 0) / cells.length;
  const [mx, my] = [mid('x'), mid('y')];
  const off = (c: Cell) => Math.hypot(c.x - mx, c.y - my);
  return cells
    .map((cell, i) => ({ cell, i }))
    .sort((a, b) => off(a.cell) - off(b.cell) || a.i - b.i)
    .map(({ cell }) => cell);
}

/** The rear pieces in the order they take the middle of the Back Row. */
const REAR: PieceType[] = ['king', 'queen', 'rook', 'bishop', 'knight'];

/**
 * A Force placed on its home for its Player: pawns on the frontmost free cells and the rest
 * on the rearmost, each row filled from the middle.
 */
export function placed(board: Board, owner: Seat, force: Force): Record<CellId, Piece> {
  const home = board.homeCells(owner).map((id) => board.cell(id)!);
  const back = fromTheMiddle(home.filter((c) => c.backRow));
  const front = fromTheMiddle(home.filter((c) => !c.backRow));
  const pieces: Record<CellId, Piece> = {};
  const put = (cells: Cell[], type: PieceType) => {
    const free = cells.find((c) => !pieces[c.id]);
    if (free) pieces[free.id] = { type, owner };
  };
  for (const type of REAR) {
    for (let n = 0; n < force[type]; n++) put([...back, ...front], type);
  }
  for (let n = 0; n < force.pawn; n++) put([...front, ...back], 'pawn');
  return pieces;
}
