/** What a Mode decides: how points are scored, and when and for whom the game ends. */
import type { Board, Seat } from './board.ts';
import type { Piece } from './movement.ts';
import type { Game, ModeId } from './types.ts';

export interface Mode {
  name: string;
  /** The points a Player scores when their move takes this piece. */
  capture?(board: Board, taken: Piece): number;
  /** Asked after every move: the Players who win here and now, if the Mode ends the game. */
  winners?(game: Game): Seat[] | null;
  /** What a sole survivor is credited for the Rounds that will not be played. */
  survivorCredit?(left: { game: Game; seat: Seat; roundsLeft: number }): number;
  /** A tie for first: the winners if the Mode settles it itself, or null for Sudden Death. */
  breakTie?(game: Game, tied: Seat[]): Seat[] | null;
}

export const MODES: Record<ModeId, Mode> = {
  bodyCount: {
    name: 'Body Count',
    // A capture scores the captured piece's cost as it stands, so a promoted queen is 9.
    capture: (board, taken) => board.costs[taken.type],
  },
};
