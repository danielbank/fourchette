/** Bots that do anything the rules allow, at random: a Force, an arrangement, a move. */
import {
  createBoard,
  forceCap,
  forceCost,
  forceSize,
  kingMaximum,
  kingMinimum,
  PIECE_TYPES,
} from '../rules/index.ts';
import type { Action, Arrangement, Force, PieceType, PlayerView } from '../rules/index.ts';

/** The next float in [0, 1). */
export type Rand = () => number;

/** mulberry32, the generator the rules use, kept apart so the bots never touch a game's draws. */
export function seeded(seed: number): Rand {
  let state = seed | 0;
  return () => {
    let t = (state = (state + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const among = <T>(rand: Rand, items: readonly T[]): T => items[Math.floor(rand() * items.length)]!;

/** How likely a bot is to stop buying while it could still afford something. */
const STOP_EARLY = 0.05;

/** A Force the Draft will lock: the kings the Mode requires, then pieces bought at random. */
export function randomForce(rand: Rand, view: PlayerView): Force {
  const game = view.game!;
  const board = createBoard(game.seats.length);
  const cap = forceCap(board, game.yourSeat!);
  const force = Object.fromEntries(PIECE_TYPES.map((type) => [type, 0])) as Force;
  force.king = kingMinimum(view.settings);
  const most = kingMaximum(view.settings);
  for (;;) {
    const left = game.draft.budget - forceCost(board, force);
    const fits = (type: PieceType) =>
      board.costs[type] <= left && (type !== 'king' || most === null || force.king < most);
    const options = forceSize(force) < cap ? PIECE_TYPES.filter(fits) : [];
    if (options.length === 0) return force;
    if (forceSize(force) > 0 && rand() < STOP_EARLY) return force;
    force[among(rand, options)] += 1;
  }
}

/** Every piece of the Force on a cell of the home, anywhere at all. */
export function randomArrangement(rand: Rand, view: PlayerView): Arrangement {
  const game = view.game!;
  const seat = game.yourSeat!;
  const free = [...createBoard(game.seats.length).homeCells(seat)];
  const cells: Arrangement = {};
  for (const type of PIECE_TYPES) {
    for (let n = game.draft.forces[seat]?.[type] ?? 0; n > 0; n--) {
      const [cell] = free.splice(Math.floor(rand() * free.length), 1);
      cells[cell!] = type;
    }
  }
  return cells;
}

/** One of the legal moves the Player's own view offers. */
export function randomMove(rand: Rand, view: PlayerView): Action {
  const { from, to, target, zig, promote } = among(rand, view.game!.moves);
  return { type: 'move', from, to, target, zig, promote };
}
