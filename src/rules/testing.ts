/** Helpers for engine tests: tables and positions set up directly. */
import { applyAction } from './apply.ts';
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
  let g = newGame(settings);
  for (let i = 0; i < players; i++) {
    g = act(g, [`p${i}`, { type: 'join', name: `P${i}`, colour: COLOURS[i]! }]);
  }
  return g;
}

/** A started game, with the draw undone: Player pn sits at seat n and seat 0 moves first. */
export function started(players: number, settings: Partial<Settings> = {}): GameState {
  const g = act(lobby(players, settings), ['p0', { type: 'start' }]);
  const seats = g.players.map((p) => p.id);
  return { ...g, game: { ...g.game!, seats, first: 0, turn: 0 } };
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
