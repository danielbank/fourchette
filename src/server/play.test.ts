import { afterEach, describe, expect, it } from 'vitest';
import { COLOURS, type Move, type PlayerView } from '../rules/index.ts';
import { startServer, type RunningServer } from './app.ts';
import { connect, type TestClient } from './testing.ts';

let server: RunningServer;
const clients: TestClient[] = [];
afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
});

/** A server with this many devices joined; the first is the host. */
async function table(players: number, seed = 1) {
  server = await startServer({ seed });
  const devices: TestClient[] = [];
  for (let i = 0; i < players; i++) {
    const c = await connect(server.url, `token-${i}`);
    clients.push(c);
    devices.push(c);
    await c.act({ type: 'join', name: `P${i}`, colour: COLOURS[i]! });
  }
  return devices;
}

const inPlay = (v: PlayerView) => v.phase === 'play';

/** The device whose turn it is, once every device has caught up with the same turn. */
async function mover(devices: TestClient[]): Promise<{ device: TestClient; view: PlayerView }> {
  const turn = server.table.state.game!.turn;
  const round = server.table.state.game!.round;
  const views = await Promise.all(
    devices.map((d) => d.view((v) => v.game?.turn === turn && v.game.round === round)),
  );
  const i = views.findIndex((v) => v.game?.yourSeat === turn);
  return { device: devices[i]!, view: views[i]! };
}

/** Each device in turn plays a quiet move if it has one, until the game ends. */
async function playOut(devices: TestClient[]) {
  while (server.table.state.phase === 'play') {
    const { device, view } = await mover(devices);
    const moves = view.game!.moves;
    const choice = moves.find((m: Move) => !m.capture) ?? moves[0]!;
    const { from, to, target, zig, promote } = choice;
    expect(await device.act({ type: 'move', from, to, target, zig, promote })).toEqual({
      ok: true,
    });
  }
  return Promise.all(devices.map((d) => d.view((v) => v.phase === 'ended')));
}

describe('Two devices playing Body Count', () => {
  it('only the host starts the game, and both devices then see the board', async () => {
    const [host, guest] = await table(2);
    expect(await guest!.act({ type: 'start' })).toMatchObject({ ok: false });
    expect(await host!.act({ type: 'start' })).toEqual({ ok: true });
    const a = (await host!.view(inPlay)).game!;
    const b = (await guest!.view(inPlay)).game!;
    expect([a.yourSeat, b.yourSeat].sort()).toEqual([0, 1]);
    expect(Object.keys(b.pieces)).toHaveLength(32);
    const [toMove, waiting] = a.yourSeat === a.turn ? [a, b] : [b, a];
    expect(toMove.moves).toHaveLength(20);
    expect(waiting.moves).toEqual([]);
  });

  it('the server refuses an illegal move and a move out of turn', async () => {
    const devices = await table(2);
    await devices[0]!.act({ type: 'start' });
    await devices[1]!.view(inPlay);
    const { device, view } = await mover(devices);
    const other = devices.find((d) => d !== device)!;
    const legal = view.game!.moves[0]!;
    expect(await other.act({ type: 'move', from: legal.from, to: legal.to })).toEqual({
      ok: false,
      error: 'It is not your turn',
    });
    expect(await device.act({ type: 'move', from: legal.from, to: legal.from })).toEqual({
      ok: false,
      error: 'That move is not legal',
    });
    expect(server.table.state.game?.lastMove).toBeNull();
  });

  it('a full game runs to the round limit and ends with a ranking', async () => {
    const devices = await table(2);
    await devices[0]!.act({ type: 'start' });
    const [end] = await playOut(devices);
    expect(end!.game?.round).toBe(25);
    expect(end!.game?.ranking).toHaveLength(2);
    const anyMove = { type: 'move', from: '1,0', to: '2,2' } as const;
    expect(await devices[0]!.act(anyMove)).toMatchObject({ ok: false });
  });
});

describe('Four devices playing Body Count', () => {
  it('each device is dealt its own seat on the 14×14 board', async () => {
    const devices = await table(4);
    await devices[0]!.act({ type: 'start' });
    const views = await Promise.all(devices.map((d) => d.view(inPlay)));
    expect(views.map((v) => v.game!.yourSeat).sort()).toEqual([0, 1, 2, 3]);
    expect(Object.keys(views[0]!.game!.pieces)).toHaveLength(64);
    expect(views.filter((v) => v.game!.moves.length > 0)).toHaveLength(1);
  });

  it('a full game runs to the round limit, every device ending on the same ranking', async () => {
    const devices = await table(4);
    await devices[0]!.act({ type: 'start' });
    const ends = await playOut(devices);
    expect(ends[0]!.game?.round).toBe(25);
    expect(ends[0]!.game?.ranking).toHaveLength(4);
    for (const end of ends) expect(end.game?.ranking).toEqual(ends[0]!.game?.ranking);
  });

  it('seats and the first Player differ between servers started at different times', async () => {
    const draws = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const devices = await table(4, seed);
      await devices[0]!.act({ type: 'start' });
      const { seats, first } = server.table.state.game!;
      const names = seats.map((id) => server.table.state.players.find((p) => p.id === id)?.name);
      draws.add(`${names.join()} first ${first}`);
      for (const c of clients.splice(0)) c.close();
      await server.close();
    }
    expect(draws.size).toBeGreaterThan(1);
  });
});

describe.each([
  [3, 15],
  [5, 9],
  [6, 9],
])('%i devices playing Body Count on the hexagon board', (players, force) => {
  it('each device is dealt its own seat and force', async () => {
    const devices = await table(players);
    expect(await devices[0]!.act({ type: 'start' })).toEqual({ ok: true });
    const views = await Promise.all(devices.map((d) => d.view(inPlay)));
    expect(views.map((v) => v.game!.yourSeat).sort()).toEqual(
      Array.from({ length: players }, (_, seat) => seat),
    );
    expect(Object.keys(views[0]!.game!.pieces)).toHaveLength(players * force);
  });

  it('a full game runs to the round limit, every device ending on the same ranking', async () => {
    const devices = await table(players);
    await devices[0]!.act({ type: 'start' });
    const ends = await playOut(devices);
    expect(ends[0]!.game?.round).toBe(25);
    expect(ends[0]!.game?.ranking).toHaveLength(players);
    for (const end of ends) expect(end.game?.ranking).toEqual(ends[0]!.game?.ranking);
  });

  it('a steered pawn’s Lane reaches its owner’s device and no other', async () => {
    const devices = await table(players);
    await devices[0]!.act({ type: 'start' });
    await Promise.all(devices.map((d) => d.view(inPlay)));
    const { device, view } = await mover(devices);
    // The last Lane offered: at five and six Players it can be an alternating one.
    const { from, to, target, zig } = view
      .game!.moves.filter((m) => m.target !== undefined)
      .at(-1)!;
    expect(await device.act({ type: 'move', from, to, target, zig })).toEqual({ ok: true });
    for (const d of devices) {
      const after = await d.view((v) => v.game?.lastMove?.to === to);
      const pawn = after.game!.pieces[to]!;
      if (d === device) expect(pawn.target).toBe(target);
      else expect(Object.keys(pawn).sort()).toEqual(['facing', 'owner', 'type']);
    }
  });
});
