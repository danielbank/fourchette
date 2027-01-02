import { afterEach, describe, expect, it } from 'vitest';
import { COLOURS, type PlayerView, type Settings } from '../rules/index.ts';
import { startServer, type RunningServer } from './app.ts';
import { connect, type TestClient } from './testing.ts';

let server: RunningServer;
const clients: TestClient[] = [];
afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
});

async function device(token: string) {
  const c = await connect(server.url, token);
  clients.push(c);
  return c;
}

/**
 * A table whose time runs 200 times faster, so the 60 seconds a Player who is away is given
 * pass in 0.3. The first device is the host.
 */
async function table(players: number, settings: Partial<Settings> = {}) {
  server = await startServer({ seed: 1, speed: 200, settings: { mode: 'bodyCount', ...settings } });
  const devices: TestClient[] = [];
  for (let i = 0; i < players; i++) {
    const c = await device(`token-${i}`);
    devices.push(c);
    await c.act({ type: 'join', name: `P${i}`, colour: COLOURS[i]! });
  }
  return devices;
}

const inPhase = (phase: PlayerView['phase']) => (v: PlayerView) => v.phase === phase;
const awayOf = (v: PlayerView, name: string) => v.players.find((p) => p.name === name)!.away;
const seatOf = (v: PlayerView, name: string) =>
  v.game!.seats.indexOf(v.players.find((p) => p.name === name)!.id);

/** In play with nobody having lifted a finger: a short Setup Timer drafts and deploys for all. */
async function inPlay(players: number) {
  const devices = await table(players, { setupTimer: 2000 });
  await devices[0]!.act({ type: 'start' });
  await Promise.all(devices.map((d) => d.view(inPhase('play'))));
  return devices;
}

/** This device makes its first legal move, once it is its turn. */
async function moves(d: TestClient) {
  const view = await d.view((v) => v.phase !== 'play' || v.game!.turn === v.game!.yourSeat);
  if (view.phase !== 'play') return { ok: false };
  const { from, to, target, zig, promote } = view.game!.moves[0]!;
  return d.act({ type: 'move', from, to, target, zig, promote });
}

describe('A device that drops', () => {
  it('the host’s: the game goes on, and their turn is played for them after 60 seconds', async () => {
    const [host, guest] = await inPlay(2);
    const hostSeat = seatOf(host!.latest()!, 'P0');
    host!.close();
    const told = await guest!.view((v) => awayOf(v, 'P0') !== null);
    expect(told.phase).toBe('play');
    if (told.game!.turn !== hostSeat) expect(await moves(guest!)).toEqual({ ok: true });
    const waiting = await guest!.view((v) => v.game!.turn === hostSeat);
    expect(waiting.deadline! - waiting.now).toBeGreaterThan(0);
    expect(waiting.deadline! - waiting.now).toBeLessThanOrEqual(60_000);
    const played = await guest!.view((v) => v.game!.autoPlayed[hostSeat] === 1);
    expect(played.phase).toBe('play');
    expect(played.game!.turn).toBe(1 - hostSeat);
    // The guest is here, so nothing hurries them.
    expect(played.deadline).toBeNull();
  });

  it('that reconnects regains control at once', async () => {
    const [host, guest] = await inPlay(2);
    host!.close();
    await guest!.view((v) => awayOf(v, 'P0') !== null);
    const again = await device('token-0');
    const back = await guest!.view((v) => awayOf(v, 'P0') === null);
    expect(back.deadline).toBeNull();
    const mine = await again.view((v) => v.game?.yourSeat != null);
    expect(mine.you).toBe(mine.hostId);
    if (mine.game!.turn !== mine.game!.yourSeat) expect(await moves(guest!)).toEqual({ ok: true });
    expect(await moves(again)).toEqual({ ok: true });
  });

  it('a Player rejoins by name from another device, which the old one cannot undo', async () => {
    const [host, guest] = await inPlay(2);
    const tablet = await device('token-tablet');
    const watching = await tablet.view(inPhase('play'));
    expect(watching.you).toBeNull();
    // Nobody takes the place of a Player who is here.
    expect(await tablet.act({ type: 'rejoin', name: 'P0' })).toMatchObject({ ok: false });
    host!.close();
    await tablet.view((v) => awayOf(v, 'P0') !== null);
    expect(await tablet.act({ type: 'rejoin', name: 'P0' })).toEqual({ ok: true });
    const mine = await tablet.view((v) => v.you !== null);
    expect(mine.hostId).toBe(mine.you);
    expect(mine.game!.yourSeat).toBe(seatOf(mine, 'P0'));
    expect(awayOf(mine, 'P0')).toBeNull();
    if (mine.game!.turn !== mine.game!.yourSeat) expect(await moves(guest!)).toEqual({ ok: true });
    expect(await moves(tablet)).toEqual({ ok: true });

    // The device they left comes back: it is only watching now.
    const old = await device('token-0');
    const seen = await old.view(inPhase('play'));
    expect(seen.you).toBeNull();
    expect(seen.game!.yourSeat).toBeNull();
    expect(awayOf(seen, 'P0')).toBeNull();
  });

  it('is removed after three turns in a row played for it', async () => {
    const [host, guest] = await inPlay(2);
    const hostSeat = seatOf(host!.latest()!, 'P0');
    host!.close();
    for (let turn = 1; turn <= 3; turn++) {
      const v = await guest!.view(
        (v) =>
          v.phase === 'ended' || v.game!.turn !== hostSeat || v.game!.autoPlayed[hostSeat]! >= turn,
      );
      if (v.phase === 'play' && v.game!.turn !== hostSeat) await moves(guest!);
      await guest!.view((v) => v.phase === 'ended' || v.game!.autoPlayed[hostSeat]! >= turn);
    }
    const over = await guest!.view(inPhase('ended'));
    expect(over.game!.eliminated[hostSeat]).toBe(true);
    expect(Object.values(over.game!.pieces).some((p) => p.owner === hostSeat)).toBe(false);
    expect(over.game!.result).toMatchObject({ reason: 'lastPlayer' });
  });

  it('in the Draft is given 60 seconds once everyone else is Ready', async () => {
    const [host, guest] = await table(2);
    await host!.act({ type: 'start' });
    await guest!.view(inPhase('draft'));
    host!.close();
    const told = await guest!.view((v) => awayOf(v, 'P0') !== null);
    expect(told.deadline).toBeNull();
    await guest!.act({ type: 'draft', force: { king: 1, pawn: 2 } });
    await guest!.act({ type: 'ready', ready: true });
    const waiting = await guest!.view((v) => v.deadline !== null);
    expect(waiting.phase).toBe('draft');
    const open = await guest!.view(inPhase('deploy'));
    const hostSeat = seatOf(open, 'P0');
    expect(open.game!.draft.forces[hostSeat]).toMatchObject({ pawn: 16 });
  });
});

describe('Leaving on purpose', () => {
  it('a Player resigns, and every device sees them out with their pieces gone', async () => {
    const [host, guest, third] = await inPlay(3);
    const seat = seatOf(third!.latest()!, 'P2');
    expect(await third!.act({ type: 'resign' })).toEqual({ ok: true });
    for (const d of [host!, guest!, third!]) {
      const v = await d.view((v) => v.game!.eliminated[seat] === true);
      expect(v.phase).toBe('play');
      expect(Object.values(v.game!.pieces).some((p) => p.owner === seat)).toBe(false);
    }
  });

  it('only the host removes a Player', async () => {
    const [host, guest, third] = await inPlay(3);
    const view = third!.latest()!;
    const id = (name: string) => view.players.find((p) => p.name === name)!.id;
    expect(await guest!.act({ type: 'remove', player: id('P2') })).toMatchObject({ ok: false });
    expect(await host!.act({ type: 'remove', player: id('P2') })).toEqual({ ok: true });
    const seen = await third!.view((v) => v.game!.eliminated[seatOf(v, 'P2')] === true);
    expect(seen.phase).toBe('play');
  });
});
