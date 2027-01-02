/** The shapes the rules engine speaks: state in, action in, state and views out. */
import type { CellId, Seat } from './board.ts';
import type { Move, Piece, PieceType } from './movement.ts';

export type PlayerId = string;

export const COLOURS = ['red', 'blue', 'green', 'orange', 'purple', 'teal'] as const;
export type Colour = (typeof COLOURS)[number];

export const MAX_PLAYERS = 6;
export const MAX_NAME_LENGTH = 16;

export interface Player {
  id: PlayerId;
  name: string;
  colour: Colour;
}

export type Phase = 'lobby' | 'draft' | 'deploy' | 'play' | 'ended';

/** The Modes that can be played. */
export type ModeId =
  | 'kingOfTheHill'
  | 'lastManOnTheHill'
  | 'territories'
  | 'reverseCaptureTheFlag'
  | 'classicChess'
  | 'bodyCount';

export interface Settings {
  mode: ModeId;
  /** The game ends after the last Player's turn of this Round; null for no limit. */
  roundLimit: number | null;
  /** What each Player may spend in the Draft; null for the default at that number of Players. */
  budget: number | null;
  /** The fewest kings a Force may hold; null for the Mode's own default. */
  kingMinimum: number | null;
  /** The most kings a Force may hold; null for the Mode's own default, which may be no limit. */
  kingMaximum: number | null;
  /** Whether a pawn may promote to a king; null for the Mode's own default. */
  kingPromotion: boolean | null;
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'kingOfTheHill',
  roundLimit: 25,
  budget: null,
  kingMinimum: null,
  kingMaximum: null,
  kingPromotion: null,
};

/** The most extra Rounds a tie for first is played on for. */
export const SUDDEN_DEATH_ROUNDS = 5;

/** The pieces a Player bought in the Draft: how many of each kind. */
export type Force = Record<PieceType, number>;

export interface Draft {
  /** What each Player may spend. Unspent Budget is lost. */
  budget: number;
  /** Each seat's Force so far. Private to its Player until every Player is Ready. */
  forces: Force[];
  /** Which seats are Ready. Public. */
  ready: boolean[];
}

/** Pieces of one Player's Force on cells of their home. */
export type Arrangement = Record<CellId, PieceType>;

export interface Deployment {
  /** Each seat's arrangement so far. Private to its Player until every Player is Ready. */
  placed: Arrangement[];
  /** Which seats are Ready. Public. */
  ready: boolean[];
}

/** How a game ended, and for whom. */
export interface Result {
  /**
   * What ended it: the Round limit, a Sudden Death Round, one Player left, a Stalemate, or
   * the Mode's own rule.
   */
  reason: 'roundLimit' | 'suddenDeath' | 'lastPlayer' | 'stalemate' | 'mode';
  /** The winner, or the Players who share the win. Nobody, in a Stalemate. */
  winners: Seat[];
  /** In a Stalemate: the seat that had pieces and no legal move. */
  stuck?: Seat;
  /** When the Mode decided it: what decided it, in a sentence. */
  why?: string;
}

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
  /** The Draft that opened this game; its Forces stay on show once revealed. */
  draft: Draft;
  /** The Deployment that followed it. The board is empty until every Player is Ready. */
  deploy: Deployment;
  /** Each seat's score. */
  scores: number[];
  /** Which seats are Eliminated. They keep their score and take no more turns. */
  eliminated: boolean[];
  lastMove: { from: CellId; to: CellId } | null;
  /** How many moves have been made. */
  plies: number;
  /**
   * Each seat's most recent Touch: the number of the move that last took one of its pieces
   * onto the Hill from outside it, or null if it never has.
   */
  lastTouch: (number | null)[];
  /** The Eliminated seats, in the order they went out. */
  outOrder: Seat[];
  /** Who owns each of the board's Regions: a seat, or null for nobody. */
  owners: (Seat | null)[];
  /** The extra Round being played after a tie for first, from 1; 0 before any. */
  suddenDeath: number;
  /** How the game ended, once it has. */
  result: Result | null;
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
  /** The host starts the game, which opens the Draft. */
  | { type: 'start' }
  /** A Player sets their whole Force, within the Budget and the size of their home. */
  | { type: 'draft'; force: Partial<Force> }
  /** A Player sets their whole arrangement so far: pieces of their Force on cells of their home. */
  | { type: 'deploy'; cells: Arrangement }
  /**
   * Ready locks a Force or an arrangement and un-Ready opens it; the Draft and the Deployment
   * each end when the last Player readies.
   */
  | { type: 'ready'; ready: boolean }
  /** A pawn's first move names its Target; a move onto the Target's Back Row names the promotion. */
  | { type: 'move'; from: CellId; to: CellId; target?: Seat; zig?: 0 | 1; promote?: PieceType }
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
  /** In the Draft: why the viewer cannot be Ready yet, or null if they can or already are. */
  draftBlocked: string | null;
  game: GameView | null;
}

/** A piece as a device is shown it. */
export interface PieceView extends Piece {
  /** A pawn's Facing, in degrees clockwise from seat 0's straight ahead. Public. */
  facing?: number;
}

export interface DraftView extends Omit<Draft, 'forces'> {
  /** The viewer's own Force; the others are null until every Force is revealed. */
  forces: (Force | null)[];
}

export interface DeploymentView extends Omit<Deployment, 'placed'> {
  /** The viewer's own arrangement; the others are null until all are revealed. */
  placed: (Arrangement | null)[];
}

export interface GameView extends Omit<Game, 'pieces' | 'draft' | 'deploy' | 'owners'> {
  draft: DraftView;
  deploy: DeploymentView;
  /** Other Players' pawns come without their Target until the game has ended. */
  pieces: Record<CellId, PieceView>;
  /** The viewer's seat, or null for a device that is only watching. */
  yourSeat: Seat | null;
  /** The viewer's legal moves, when it is their turn. */
  moves: Move[];
  /** In a Mode that scores the Hill: what each seat has on it, a king counting two. */
  onHill: number[] | null;
  /** In a Mode that scores Regions: who owns each of the board's Regions. */
  owners: (Seat | null)[] | null;
  /**
   * In Reverse Capture the Flag: how many rows each seat's nearest king is from a surviving
   * enemy's Back Row, or null for a seat with no king.
   */
  kingRows: (number | null)[] | null;
  /** In a Mode with check: whether each seat's last king is attacked. */
  inCheck: boolean[] | null;
}
