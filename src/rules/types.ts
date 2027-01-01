/** The shapes the rules engine speaks: state in, action in, state and views out. */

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

export type Phase = 'lobby';

export interface GameState {
  phase: Phase;
  /** In the order they joined. */
  players: Player[];
  /** The first Player to join; only the host changes settings and starts the game. */
  hostId: PlayerId | null;
}

export type Action = { type: 'join'; name: string; colour: Colour };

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
}
