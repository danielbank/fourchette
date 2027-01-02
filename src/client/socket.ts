/** The one socket to the server, the seat token, and the latest view as a tiny store. */
import { io } from 'socket.io-client';
import type { Action, PlayerView } from '../rules/index.ts';
import type { ServerInfo } from '../server/app.ts';

/** `?seat=anything` gives a tab its own seat, so one browser can play several Players. */
const extraSeat = new URLSearchParams(window.location.search).get('seat');
const TOKEN_KEY = extraSeat ? `fourchette.seat.${extraSeat}` : 'fourchette.seat';

function seatToken(): string {
  try {
    const existing = localStorage.getItem(TOKEN_KEY);
    if (existing) return existing;
    const fresh = crypto.randomUUID();
    localStorage.setItem(TOKEN_KEY, fresh);
    return fresh;
  } catch {
    // No storage, or a page not served securely: still playable, just not across reloads.
    return Math.random().toString(36).slice(2);
  }
}

export const socket = io({ auth: { token: seatToken() } });

export interface Connection {
  view: PlayerView | null;
  server: ServerInfo | null;
  /** When the view arrived, by this device's own steady clock. */
  arrived: number;
}

let latest: Connection = { view: null, server: null, arrived: 0 };
const listeners = new Set<() => void>();
function set(next: Connection) {
  latest = next;
  for (const l of listeners) l();
}

socket.on('view', (view: PlayerView) => set({ ...latest, view, arrived: performance.now() }));
socket.on('server', (server: ServerInfo) => set({ ...latest, server }));

export const connectionStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get: () => latest,
};

export function send(action: Action): Promise<{ ok: boolean; error?: string }> {
  return new Promise((resolve) => socket.emit('action', action, resolve));
}

// In development, the console can act for this tab: `fourchette.send({ type: 'start' })`.
if (import.meta.env.DEV) Object.assign(window, { fourchette: { send, store: connectionStore } });
