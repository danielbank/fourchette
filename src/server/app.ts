/** One Express port serving the built client and Socket.IO. */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import express from 'express';
import { Server } from 'socket.io';
import { RuleError, type Action, type Settings } from '../rules/index.ts';
import { Table } from './table.ts';

export interface ServerOptions {
  port?: number;
  /** Folder of the built client to serve, if any. */
  clientDir?: string;
  /** Settings the table starts with, in place of the defaults. */
  settings?: Partial<Settings>;
  /** Seeds the draws of seats and first Player; the time, unless a test fixes it. */
  seed?: number;
  /** How many times faster than real time the Clocks run; tests use it to wait less. */
  speed?: number;
}

export interface RunningServer {
  url: string;
  port: number;
  table: Table;
  close(): Promise<void>;
}

/** What a device needs to show the address other devices join at. */
export interface ServerInfo {
  /** This machine's addresses on the local network, most likely first. */
  lanHosts: string[];
  port: number;
}

/** IPv4 addresses other devices on the network can reach this machine at. */
export function lanHosts(): string[] {
  return Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal)
    .map((a) => a.address);
}

function describe(err: unknown): string {
  if (err instanceof RuleError) return err.message;
  console.error(err);
  return 'Something went wrong on the server';
}

export async function startServer(options: ServerOptions = {}): Promise<RunningServer> {
  const app = express();
  if (options.clientDir) app.use(express.static(options.clientDir));
  const http = createServer(app);
  const io = new Server(http);
  const table = new Table(options.settings, options.seed, options.speed);

  table.onChange(() => {
    for (const socket of io.sockets.sockets.values()) {
      socket.emit('view', table.view(socket.data.playerId));
    }
  });

  io.on('connection', (socket) => {
    const token: unknown = socket.handshake.auth.token;
    const id = table.playerFor(typeof token === 'string' && token ? token : socket.id);
    socket.data.playerId = id;
    const info: ServerInfo = { lanHosts: lanHosts(), port: (http.address() as AddressInfo).port };
    socket.emit('server', info);
    socket.emit('view', table.view(id));
    table.connected(id, true);
    socket.on('disconnect', () => table.connected(id, false));

    socket.on('action', (action: Action, ack: (res: { ok: boolean; error?: string }) => void) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        table.act(id, action);
        reply({ ok: true });
      } catch (err) {
        reply({ ok: false, error: describe(err) });
      }
    });
  });

  await new Promise<void>((resolve) => http.listen(options.port ?? 0, resolve));
  const port = (http.address() as AddressInfo).port;
  return {
    url: `http://localhost:${port}`,
    port,
    table,
    close: () => {
      table.close();
      return new Promise((resolve) => io.close(() => resolve()));
    },
  };
}
