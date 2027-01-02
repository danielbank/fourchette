/** What a Mode decides: how points are scored, and when and for whom the game ends. */
import type { Board, Seat } from './board.ts';
import type { Piece } from './movement.ts';
import { SUDDEN_DEATH_ROUNDS, type Game, type ModeId, type Settings } from './types.ts';

/** A Mode's ruling that the game is over: who wins, and what decided it, in a sentence. */
export interface Verdict {
  winners: Seat[];
  why: string;
}

export interface Mode {
  name: string;
  /** Whether the Mode scores the Hill, so that it is drawn and counted. */
  hill?: boolean;
  /** Whether the Mode scores Regions, so that they and their owners are drawn. */
  regions?: boolean;
  /** Whether the Mode is won with a king on a Back Row, so that each Player's nearest is shown. */
  flag?: boolean;
  /** The fewest kings a Force may hold, unless the table says otherwise: none if left out. */
  kingMinimum?: number;
  /** Whether a pawn may promote to a king, unless the table says otherwise: not if left out. */
  kingPromotion?: boolean;
  /** The most kings a Force may hold here, unless the table says otherwise: no limit if left out. */
  kingMaximum?: number;
  /** Settings that start out different in this Mode. */
  defaults?: Partial<Settings>;
  /**
   * Whether the Mode has check: a Player may not leave their last king attacked, is out when
   * mated at the start of their turn or when that king is captured, and their pieces then leave
   * the board.
   */
  check?: boolean;
  /** How Players who did not win are ordered, best first by the larger number: the score if left out. */
  standing?(at: { game: Game; board: Board; seat: Seat }): number;
  /** Whether the Mode awards no points at all, so that there is no score to show. */
  scoreless?: boolean;
  /** The points a Player scores when their move takes this piece. */
  capture?(at: { board: Board; taken: Piece }): number;
  /** Asked after every move: a ruling, if the Mode ends the game here and now. */
  winners?(at: { game: Game; board: Board }): Verdict | null;
  /** Called as a Player's turn starts. It may score, and may rule the game over. */
  turnStart?(at: { game: Game; board: Board; seat: Seat }): Verdict | null;
  /** What a sole survivor is credited for the Rounds that will not be played. */
  survivorCredit?(at: { game: Game; board: Board; seat: Seat; roundsLeft: number }): number;
  /** A tie for first: a ruling if the Mode settles it itself, or null for Sudden Death. */
  breakTie?(at: { game: Game; board: Board; tied: Seat[] }): Verdict | null;
}

/** What each seat has on the Hill: every piece counts one, and a king two. */
export function onHill(game: Game, board: Board): number[] {
  const counts = game.seats.map(() => 0);
  for (const [cell, piece] of Object.entries(game.pieces)) {
    if (board.cell(cell)?.hill) counts[piece.owner]! += piece.type === 'king' ? 2 : 1;
  }
  return counts;
}

/** The fewest kings a Force may hold at this table. */
export const kingMinimum = (settings: Settings): number =>
  settings.kingMinimum ?? MODES[settings.mode].kingMinimum ?? 0;

/** The most kings a Force may hold at this table, or null for no limit. */
export const kingMaximum = (settings: Settings): number | null =>
  settings.kingMaximum ?? MODES[settings.mode].kingMaximum ?? null;

/** Whether a pawn may promote to a king at this table. */
export const kingPromotion = (settings: Settings): boolean =>
  settings.kingPromotion ?? MODES[settings.mode].kingPromotion ?? false;

/**
 * How many rows each seat's nearest king is from the Back Row of another Player still in the
 * game: none when it stands on one. Null for a seat with no king, or with nobody to reach.
 */
export function kingRows(game: Game, board: Board): (number | null)[] {
  return game.seats.map((_, seat) => {
    const goals = alive(game).filter((other) => other !== seat);
    const rows = Object.entries(game.pieces)
      .filter(([, piece]) => piece.owner === seat && piece.type === 'king')
      .flatMap(([cell]) => goals.map((goal) => board.rowsFrom(cell, goal)));
    return rows.length > 0 ? Math.min(...rows) : null;
  });
}

/** Whether a seat has a king standing on the Back Row of another Player still in the game. */
function kingHome(game: Game, board: Board, seat: Seat): boolean {
  return Object.entries(game.pieces).some(([id, piece]) => {
    const cell = board.cell(id);
    if (piece.owner !== seat || piece.type !== 'king' || !cell?.backRow) return false;
    return cell.home !== null && cell.home !== seat && !game.eliminated[cell.home];
  });
}

/** What a seat's pieces on the board cost in the Draft. */
const material = (game: Game, board: Board, seat: Seat): number =>
  Object.values(game.pieces)
    .filter((piece) => piece.owner === seat)
    .reduce((sum, piece) => sum + board.costs[piece.type], 0);

const alive = (game: Game): Seat[] => game.eliminated.flatMap((out, seat) => (out ? [] : [seat]));

export const MODES: Record<ModeId, Mode> = {
  kingOfTheHill: {
    name: 'King of the Hill',
    hill: true,
    // A Player who starts their turn with more on the Hill than every other Player scores 1.
    turnStart({ game, board, seat }) {
      const counts = onHill(game, board);
      if (counts.every((n, s) => s === seat || n < counts[seat]!)) game.scores[seat]! += 1;
      return null;
    },
    survivorCredit: ({ roundsLeft }) => roundsLeft,
    // Level on points: the tied Player with the most recent Touch, if any of them has one.
    breakTie({ game, tied }) {
      const touched = tied.filter((seat) => game.lastTouch[seat] != null);
      if (touched.length === 0) return null;
      const latest = touched.reduce((a, b) => (game.lastTouch[a]! > game.lastTouch[b]! ? a : b));
      return { winners: [latest], why: 'Level on points, and the last of them to touch the Hill.' };
    },
  },
  lastManOnTheHill: {
    name: 'Last Man on the Hill',
    hill: true,
    scoreless: true,
    winners({ game }) {
      const left = alive(game);
      return left.length === 1 ? { winners: left, why: 'The last Player left.' } : null;
    },
    // Once the final Round is played: the first to start their turn alone on the Hill.
    turnStart({ game, board, seat }) {
      if (game.suddenDeath === 0) return null;
      const counts = onHill(game, board);
      const alone = counts[seat]! > 0 && counts.every((n, s) => s === seat || n === 0);
      return alone ? { winners: [seat], why: 'Started a turn alone on the Hill.' } : null;
    },
    // Nothing is scored, so every Round ends level. After the last extra Round, the most on
    // the Hill wins it.
    breakTie({ game, board }) {
      if (game.suddenDeath < SUDDEN_DEATH_ROUNDS) return null;
      const counts = onHill(game, board);
      const left = alive(game);
      const most = Math.max(...left.map((seat) => counts[seat]!));
      return {
        winners: left.filter((seat) => counts[seat] === most),
        why:
          most > 0
            ? `Most on the Hill after ${SUDDEN_DEATH_ROUNDS} extra Rounds.`
            : `Nobody was on the Hill after ${SUDDEN_DEATH_ROUNDS} extra Rounds.`,
      };
    },
  },
  territories: {
    name: 'Territories',
    regions: true,
    // A Player takes every Region in which they start their turn as the only Player with a
    // piece, and then scores a point for each Region they own. Owning them all wins.
    turnStart({ game, board, seat }) {
      board.regions.forEach((region, i) => {
        const inside = new Set(region.cells.flatMap((id) => game.pieces[id]?.owner ?? []));
        if (inside.size === 1 && inside.has(seat)) game.owners[i] = seat;
      });
      const owned = game.owners.filter((owner) => owner === seat).length;
      game.scores[seat]! += owned;
      return owned === board.regions.length
        ? { winners: [seat], why: 'Owned every Region at the start of a turn.' }
        : null;
    },
    survivorCredit: ({ board, roundsLeft }) => board.regions.length * roundsLeft,
  },
  reverseCaptureTheFlag: {
    name: 'Reverse Capture the Flag',
    flag: true,
    scoreless: true,
    kingMinimum: 1,
    kingPromotion: true,
    winners({ game }) {
      const left = alive(game);
      return left.length === 1 ? { winners: left, why: 'The last Player left.' } : null;
    },
    // A king that reaches a Back Row, or is promoted on one, has to last until its Player's
    // next turn starts.
    turnStart: ({ game, board, seat }) =>
      kingHome(game, board, seat)
        ? { winners: [seat], why: "Started a turn with a king on another Player's Back Row." }
        : null,
    // Nothing is scored, so every Round ends level: the nearest king decides it.
    breakTie({ game, board }) {
      const rows = kingRows(game, board);
      const racing = alive(game).filter((seat) => rows[seat] != null);
      const best = Math.min(...racing.map((seat) => rows[seat]!));
      const nearest = racing.filter((seat) => rows[seat] === best);
      if (nearest.length === 1)
        return {
          winners: nearest,
          why: 'Had the king nearest a Back Row at the end of the Round.',
        };
      if (game.suddenDeath < SUDDEN_DEATH_ROUNDS) return null;
      return nearest.length > 0
        ? {
            winners: nearest,
            why: `Kings equally near a Back Row after ${SUDDEN_DEATH_ROUNDS} extra Rounds.`,
          }
        : {
            winners: alive(game),
            why: `No king on the board after ${SUDDEN_DEATH_ROUNDS} extra Rounds.`,
          };
    },
  },
  classicChess: {
    name: 'Classic Chess',
    check: true,
    scoreless: true,
    kingMinimum: 1,
    kingMaximum: 1,
    defaults: { roundLimit: null },
    // The last survivor wins. Once nobody has anything but a king, nobody can be mated.
    winners({ game }) {
      const left = alive(game);
      if (left.length === 1) return { winners: left, why: 'The last Player left.' };
      return Object.values(game.pieces).every((piece) => piece.type === 'king')
        ? { winners: left, why: 'Only kings were left.' }
        : null;
    },
    // Where the table set a Round limit: the Player whose pieces left cost the most.
    breakTie({ game, board }) {
      const left = alive(game);
      const most = Math.max(...left.map((seat) => material(game, board, seat)));
      const richest = left.filter((seat) => material(game, board, seat) === most);
      if (richest.length === 1)
        return { winners: richest, why: 'Pieces left on the board cost the most.' };
      return game.suddenDeath < SUDDEN_DEATH_ROUNDS
        ? null
        : {
            winners: richest,
            why: `Pieces left cost the same after ${SUDDEN_DEATH_ROUNDS} extra Rounds.`,
          };
    },
    // Survivors by what they have left, then the rest in reverse order of elimination.
    standing: ({ game, board, seat }) =>
      game.eliminated[seat]
        ? game.outOrder.indexOf(seat)
        : game.seats.length + material(game, board, seat),
  },
  bodyCount: {
    name: 'Body Count',
    // A capture scores the captured piece's cost as it stands, so a promoted queen is 9.
    capture: ({ board, taken }) => board.costs[taken.type],
  },
};
