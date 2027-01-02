/** What a Mode decides: how points are scored, and when and for whom the game ends. */
import type { Board, Seat } from './board.ts';
import type { Piece } from './movement.ts';
import { SUDDEN_DEATH_ROUNDS, type Game, type ModeId } from './types.ts';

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
  bodyCount: {
    name: 'Body Count',
    // A capture scores the captured piece's cost as it stands, so a promoted queen is 9.
    capture: ({ board, taken }) => board.costs[taken.type],
  },
};
