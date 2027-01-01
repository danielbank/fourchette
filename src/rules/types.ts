/** The shapes the rules engine speaks: state in, action in, state and views out. */
import type { CellId, Seat } from './board.ts';
import type { Move, Piece, PieceType } from './movement.ts';

export type PlayerId = string;

export const COLOURS = ['red', 'blue', 'green', 'orange', 'purple', 'teal'] as const;
export type Colour = (typeof COLOURS)[number];

export const MAX_PLAYERS = 6;
export const MAX_NAME_LENGTH = 16;

/** What each piece costs in the Draft, and scores when captured in Body Count. */
export const COSTS: Record<PieceType, number> = {
  pawn: 1,
  knight: 3,
  bishop: 3,
  rook: 5,
  queen: 9,
  king: 5,
};

export interface Player {
  id: PlayerId;
  name: string;
  colour: Colour;
}

export type Phase = 'lobby' | 'play' | 'ended';

export interface Settings {
  /** The game ends after the last Player's turn of this Round. */
  roundLimit: number;
}

export const DEFAULT_SETTINGS: Settings = { roundLimit: 25 };

/** One Player's place in the final ranking. Players level on score share a rank. */
export interface Standing {
  seat: Seat;
  score: number;
  rank: number;
}

/** A game in progress or just finished. */
export interface Game {
  /** Who sits where: the Player id at each seat. */
  seats: PlayerId[];
  pieces: Record<CellId, Piece>;
  /** The seat whose turn it is. */
  turn: Seat;
  /** The seat that moves first in every Round. */
  first: Seat;
  /** The Round being played, from 1. */
  round: number;
  /** Each seat's score. */
  scores: number[];
  /** Which seats are Eliminated. They keep their score and take no more turns. */
  eliminated: boolean[];
  lastMove: { from: CellId; to: CellId } | null;
  /** The final ranking, best first, once the game has ended. */
  ranking: Standing[] | null;
}

export interface GameState {
  phase: Phase;
  /** In the order they joined. */
  players: Player[];
  /** The first Player to join; only the host changes settings and starts the game. */
  hostId: PlayerId | null;
  settings: Settings;
  game: Game | null;
  /** The seeded random generator's state: the engine draws seats and the first Player from it. */
  rng: number;
}

export type Action =
  | { type: 'join'; name: string; colour: Colour }
  /** The host starts the game. */
  | { type: 'start' }
  /** A pawn's first move names its Target; a move onto the Target's Back Row names the promotion. */
  | { type: 'move'; from: CellId; to: CellId; target?: Seat; promote?: PieceType }
  /** The host takes the table back to the lobby after a game. */
  | { type: 'toLobby' };

export interface ActionResult {
  state: GameState;
}

/** What one device is shown: the state with other Players' hidden information removed. */
export interface PlayerView {
  phase: Phase;
  players: Player[];
  hostId: PlayerId | null;
  /** The viewer's Player id, or null until they join. */
  you: PlayerId | null;
  settings: Settings;
  /** Why the host cannot start the game yet, or null if they can. */
  startBlocked: string | null;
  game: GameView | null;
}

/** A piece as a device is shown it. */
export interface PieceView extends Piece {
  /** A pawn's Facing, in degrees clockwise from seat 0's straight ahead. Public. */
  facing?: number;
}

export interface GameView extends Omit<Game, 'pieces'> {
  /** Other Players' pawns come without their Target until the game has ended. */
  pieces: Record<CellId, PieceView>;
  /** The viewer's seat, or null for a device that is only watching. */
  yourSeat: Seat | null;
  /** The viewer's legal moves, when it is their turn. */
  moves: Move[];
}
