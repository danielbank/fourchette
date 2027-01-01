import type { PieceType } from './board.ts';

/** What each piece costs in the Draft, and scores when captured in Body Count. */
export const COSTS: Readonly<Record<PieceType, number>> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 5,
};
