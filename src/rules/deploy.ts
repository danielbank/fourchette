/** The Deployment: every Player secretly arranges their Force on their home, then all are revealed. */
import type { Board, Cell, CellId, PieceType, Seat } from './board.ts';
import { createBoard } from './boards.ts';
import { PIECE_TYPES } from './costs.ts';
import { RuleError } from './errors.ts';
import type { Arrangement, Deployment, Force, Game, GameState, PlayerId } from './types.ts';

export function openDeployment(seats: PlayerId[]): Deployment {
  return { placed: seats.map(() => ({})), ready: seats.map(() => false), deadline: null };
}

function deploying(g: GameState, actor: PlayerId): { game: Game; seat: Seat } {
  const { game } = g;
  if (g.phase !== 'deploy' || !game) throw new RuleError('The Deployment is not open');
  const seat = game.seats.indexOf(actor);
  if (seat === -1) throw new RuleError('You are not in this game');
  if (game.eliminated[seat]) throw new RuleError('You are out of the game');
  return { game, seat };
}

/** How many pieces of each kind a Force still has off the board. */
export function unplaced(force: Force, placed: Arrangement): Force {
  const left = { ...force };
  for (const type of Object.values(placed)) left[type] -= 1;
  return left;
}

/**
 * A Player sets their whole arrangement so far. Any piece of their Force may stand on any
 * cell of their own home, and nowhere else.
 */
export function deploy(g: GameState, actor: PlayerId, asked: unknown): void {
  const { game, seat } = deploying(g, actor);
  if (game.deploy.ready[seat]) throw new RuleError('Un-Ready to change your Deployment');
  if (typeof asked !== 'object' || asked === null) throw new RuleError('That is not a Deployment');
  const board = createBoard(game.seats.length);
  const known: readonly unknown[] = PIECE_TYPES;
  const placed: Arrangement = {};
  for (const [cell, type] of Object.entries(asked)) {
    if (board.cell(cell)?.home !== seat)
      throw new RuleError('A piece can only be placed on your own home');
    if (!known.includes(type)) throw new RuleError('There is no such piece');
    placed[cell] = type as PieceType;
  }
  if (Object.values(unplaced(game.draft.forces[seat]!, placed)).some((n) => n < 0))
    throw new RuleError('You can only place the pieces of your Force');
  game.deploy.placed[seat] = placed;
}

/**
 * Ready is there once every piece is placed; un-Ready reopens, until the last Player readies.
 * Returns whether that was the last Ready, so that play has begun.
 */
export function deployReady(g: GameState, actor: PlayerId, on: boolean): boolean {
  const { game, seat } = deploying(g, actor);
  const left = unplaced(game.draft.forces[seat]!, game.deploy.placed[seat]!);
  if (on && Object.values(left).some((n) => n > 0))
    throw new RuleError('Place every piece before you are Ready');
  game.deploy.ready[seat] = on === true;
  if (!game.deploy.ready.every(Boolean)) return false;
  reveal(g, game);
  return true;
}

/** Every arrangement is revealed together, and play begins. */
export function reveal(g: GameState, game: Game): void {
  game.deploy.placed.forEach((cells, owner) => {
    for (const [cell, type] of Object.entries(cells)) game.pieces[cell] = { type, owner };
  });
  g.phase = 'play';
}

/**
 * The Setup Timer has run out. What a Player has not placed is placed for them, pawns on the
 * frontmost free cells and the rest on the rearmost, and play begins.
 */
export function deployTimeUp(g: GameState): void {
  const { game } = g;
  if (g.phase !== 'deploy' || !game) return;
  const board = createBoard(game.seats.length);
  game.seats.forEach((_, seat) => {
    if (game.deploy.ready[seat]) return;
    const force = game.draft.forces[seat]!;
    game.deploy.placed[seat] = autoDeployment(board, seat, force, game.deploy.placed[seat]);
    game.deploy.ready[seat] = true;
  });
  reveal(g, game);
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
 * A Deployment made for a Player: pawns on the frontmost free cells and the rest on the
 * rearmost, each row filled from the middle. Pieces already placed stay where they are.
 */
export function autoDeployment(
  board: Board,
  owner: Seat,
  force: Force,
  already: Arrangement = {},
): Arrangement {
  const home = board.homeCells(owner).map((id) => board.cell(id)!);
  const back = fromTheMiddle(home.filter((c) => c.backRow));
  const front = fromTheMiddle(home.filter((c) => !c.backRow));
  const placed: Record<CellId, PieceType> = { ...already };
  const left = unplaced(force, already);
  const put = (cells: Cell[], type: PieceType) => {
    const free = cells.find((c) => !placed[c.id]);
    if (free) placed[free.id] = type;
  };
  for (const type of REAR) {
    for (let n = 0; n < left[type]; n++) put([...back, ...front], type);
  }
  for (let n = 0; n < left.pawn; n++) put([...front, ...back], 'pawn');
  return placed;
}
