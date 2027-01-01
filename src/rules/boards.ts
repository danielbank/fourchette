import type { Board } from './board.ts';
import { RuleError } from './errors.ts';
import { fivePlayerBoard, sixPlayerBoard, threePlayerBoard } from './hexBoard.ts';
import { fourPlayerBoard, twoPlayerBoard } from './squareBoard.ts';

const BUILDERS: Record<number, () => Board> = {
  2: twoPlayerBoard,
  3: threePlayerBoard,
  4: fourPlayerBoard,
  5: fivePlayerBoard,
  6: sixPlayerBoard,
};
const built = new Map<number, Board>();

/** The board for a number of Players. Boards never change, so each is built once. */
export function createBoard(players: number): Board {
  const builder = BUILDERS[players];
  if (!builder) throw new RuleError(`There is no board for ${players} Players`);
  let board = built.get(players);
  if (!board) built.set(players, (board = builder()));
  return board;
}
