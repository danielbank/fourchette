/** The table: the one game and who sits where. Pure of sockets; the app wires it up. */
import { randomUUID } from 'node:crypto';
import { applyAction, newGame, viewFor } from '../rules/index.ts';
import type { Action, GameState, PlayerId, PlayerView, Settings } from '../rules/index.ts';

export class Table {
  state: GameState;
  /** seat token → Player id */
  private seats = new Map<string, PlayerId>();
  private listeners = new Set<() => void>();

  constructor(settings: Partial<Settings> = {}, seed = Date.now()) {
    this.state = newGame(settings, seed);
  }

  /** The Player id for a seat token; a new token gets a fresh id that joins on its first action. */
  playerFor(token: string): PlayerId {
    let id = this.seats.get(token);
    if (!id) {
      id = randomUUID().slice(0, 8);
      this.seats.set(token, id);
    }
    return id;
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  act(actor: PlayerId, action: Action): void {
    this.state = applyAction(this.state, actor, action).state;
    for (const l of this.listeners) l();
  }

  view(viewer: PlayerId): PlayerView {
    return viewFor(this.state, viewer);
  }
}
