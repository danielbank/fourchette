/** The table: the one game and who sits where. Pure of sockets; the app wires it up. */
import { randomUUID } from 'node:crypto';
import { applyAction, expire, newGame, nextDeadline, viewFor } from '../rules/index.ts';
import type { Action, GameState, PlayerId, PlayerView, Settings } from '../rules/index.ts';

export class Table {
  state: GameState;
  /** seat token → Player id */
  private seats = new Map<string, PlayerId>();
  private listeners = new Set<() => void>();
  /** The wake-up for the next Clock or Setup Timer to run out. */
  private alarm: NodeJS.Timeout | null = null;
  private now: () => number;

  constructor(settings: Partial<Settings> = {}, seed = Date.now(), now: () => number = Date.now) {
    this.state = newGame(settings, seed);
    this.now = now;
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
    // The rules carry out anything overdue before the action, so a move that arrives late is late.
    this.state = applyAction(this.state, actor, action, this.now()).state;
    this.changed();
  }

  view(viewer: PlayerId): PlayerView {
    return viewFor(this.state, viewer, this.now());
  }

  /** Stops the Clocks, for a server that is shutting down. */
  close(): void {
    if (this.alarm) clearTimeout(this.alarm);
    this.alarm = null;
  }

  private changed(): void {
    this.wake();
    for (const l of this.listeners) l();
  }

  /** The Clocks are the server's: it wakes when the next one runs out and tells every device. */
  private wake(): void {
    this.close();
    const due = nextDeadline(this.state);
    if (due === null) return;
    this.alarm = setTimeout(
      () => {
        this.state = expire(this.state, this.now()).state;
        this.changed();
      },
      Math.max(0, due - this.now()),
    );
  }
}
