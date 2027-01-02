/** The table: the one game and who sits where. Pure of sockets; the app wires it up. */
import { randomUUID } from 'node:crypto';
import { applyAction, expire, newGame, nextDeadline, presence, viewFor } from '../rules/index.ts';
import type { Action, GameState, PlayerId, PlayerView, Settings } from '../rules/index.ts';

export class Table {
  state: GameState;
  /** seat token → Player id */
  private seats = new Map<string, PlayerId>();
  private listeners = new Set<() => void>();
  /** The wake-up for the next Clock or Setup Timer to run out. */
  private alarm: NodeJS.Timeout | null = null;
  private closed = false;
  /** How many connections each Player id has open: a Player with none is away. */
  private devices = new Map<PlayerId, number>();
  /** How many times faster than real time the table's time runs; more than 1 only in tests. */
  private speed: number;

  constructor(settings: Partial<Settings> = {}, seed = Date.now(), speed = 1) {
    this.state = newGame(settings, seed);
    this.speed = speed;
  }

  private now(): number {
    return Date.now() * this.speed;
  }

  /** A device of this Player id has connected, or gone: the rules hear of the first and the last. */
  connected(id: PlayerId, on: boolean): void {
    const open = (this.devices.get(id) ?? 0) + (on ? 1 : -1);
    this.devices.set(id, Math.max(0, open));
    if (open > 1 || (!on && open > 0)) return;
    this.state = presence(this.state, id, on, this.now()).state;
    this.changed();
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

  /** Stops the Clocks for good, for a server that is shutting down. */
  close(): void {
    this.closed = true;
    this.sleep();
  }

  private sleep(): void {
    if (this.alarm) clearTimeout(this.alarm);
    this.alarm = null;
  }

  private changed(): void {
    this.wake();
    for (const l of this.listeners) l();
  }

  /** The Clocks are the server's: it wakes when the next one runs out and tells every device. */
  private wake(): void {
    this.sleep();
    const due = nextDeadline(this.state);
    if (due === null || this.closed) return;
    this.alarm = setTimeout(
      () => {
        this.state = expire(this.state, this.now()).state;
        this.changed();
      },
      Math.max(0, due - this.now()) / this.speed,
    );
  }
}
