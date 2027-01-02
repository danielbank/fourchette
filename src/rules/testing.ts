/** Helpers for engine tests: tables and positions set up directly. */
import { applyAction } from './apply.ts';
import { createBoard } from './boards.ts';
import { autoDeployment } from './deploy.ts';
import type { Piece, PieceType } from './movement.ts';
import { newGame } from './setup.ts';
import { COLOURS } from './types.ts';
import type { Action, Game, GameState, PlayerId, Settings } from './types.ts';

export const sq = (col: number, row: number) => `${col},${row}`;

export function act(state: GameState, ...steps: [PlayerId, Action][]): GameState {
  for (const [actor, action] of steps) state = applyAction(state, actor, action).state;
  return state;
}

/** A lobby with Players p0, p1, … joined; p0 is the host. */
export function lobby(players: number, settings: Partial<Settings> = {}): GameState {
  // Body Count unless a test asks for another Mode: the simplest scoring to reason about.
  let g = newGame({ mode: 'bodyCount', ...settings });
  for (let i = 0; i < players; i++) {
    g = act(g, [`p${i}`, { type: 'join', name: `P${i}`, colour: COLOURS[i]! }]);
  }
  return g;
}

/**
 * The Force tests play with unless they draft their own: a Back Row by the size of the home
 * (a chess set where it fits), with pawns on every cell in front.
 */
const BACK_ROWS: Record<number, PieceType[]> = {
  8: ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'],
  7: ['rook', 'knight', 'bishop', 'king', 'bishop', 'knight', 'rook'],
  5: ['knight', 'bishop', 'king', 'bishop', 'knight'],
};

/**
 * A game in play with the Draft skipped and the draw undone: Player pn sits at seat n with
 * the fixed Force above, and seat 0 moves first.
 */
export function started(players: number, settings: Partial<Settings> = {}): GameState {
  const g = act(lobby(players, settings), ['p0', { type: 'start' }]);
  const seats = g.players.map((p) => p.id);
  const board = createBoard(players);
  const pieces: Record<string, Piece> = {};
  const { draft, deploy } = structuredClone(g.game!);
  seats.forEach((_, seat) => {
    const home = board.homeCells(seat).map((id) => board.cell(id)!);
    const backRow = BACK_ROWS[home.filter((c) => c.backRow).length] ?? [];
    home.forEach((cell, i) => {
      const type = (cell.backRow && backRow[i]) || 'pawn';
      pieces[cell.id] = { type, owner: seat };
      draft.forces[seat]![type] += 1;
      deploy.placed[seat]![cell.id] = type;
    });
    draft.ready[seat] = true;
    deploy.ready[seat] = true;
  });
  return {
    ...g,
    phase: 'play',
    game: { ...g.game!, seats, first: 0, turn: 0, pieces, draft, deploy },
  };
}

export type Placed = Record<string, readonly [PieceType, number] | Piece>;

/** A game in play with exactly these pieces on the board; seat n belongs to Player pn. */
export function position(
  players: number,
  pieces: Placed,
  game: Partial<Game> = {},
  settings: Partial<Settings> = {},
): GameState {
  const g = started(players, settings);
  const placed: Record<string, Piece> = {};
  for (const [cell, p] of Object.entries(pieces)) {
    placed[cell] = 'type' in p ? p : { type: p[0], owner: p[1] };
  }
  return { ...g, game: { ...g.game!, pieces: placed, ...game } };
}

export const moveBy = (seat: number, from: string, to: string): [PlayerId, Action] => [
  `p${seat}`,
  { type: 'move', from, to },
];

/** Every Player's Force is deployed as it would be for them, and they ready: play begins. */
export function deployed(g: GameState): GameState {
  const board = createBoard(g.game!.seats.length);
  g.game!.seats.forEach((id, seat) => {
    const cells = autoDeployment(board, seat, g.game!.draft.forces[seat]!);
    g = act(g, [id, { type: 'deploy', cells }], [id, { type: 'ready', ready: true }]);
  });
  return g;
}
