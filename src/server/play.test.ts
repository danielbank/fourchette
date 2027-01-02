import { afterEach, describe, expect, it } from 'vitest';
import {
  autoDeployment,
  COLOURS,
  createBoard,
  type Move,
  type PlayerView,
  type Settings,
} from '../rules/index.ts';
import { startServer, type RunningServer } from './app.ts';
import { connect, type TestClient } from './testing.ts';

let server: RunningServer;
const clients: TestClient[] = [];
afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
});

/** A server with this many devices joined; the first is the host. */
async function table(players: number, seed = 1, settings: Partial<Settings> = {}) {
  server = await startServer({ seed, settings: { mode: 'bodyCount', ...settings } });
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
const inDraft = (v: PlayerView) => v.phase === 'draft';

/** A Force that fits every board's Budget and home: 7 pieces. */
const FORCE = { king: 1, knight: 2, pawn: 4 };

const inDeployment = (v: PlayerView) => v.phase === 'deploy';

/** The host starts, and every device drafts the same Force, deploys it and readies. */
async function begin(devices: TestClient[]) {
  expect(await devices[0]!.act({ type: 'start' })).toEqual({ ok: true });
  for (const d of devices) {
    await d.view(inDraft);
    expect(await d.act({ type: 'draft', force: FORCE })).toEqual({ ok: true });
    expect(await d.act({ type: 'ready', ready: true })).toEqual({ ok: true });
  }
  for (const d of devices) {
    const { game } = await d.view(inDeployment);
    const seat = game!.yourSeat!;
    const cells = autoDeployment(createBoard(devices.length), seat, game!.draft.forces[seat]!);
    expect(await d.act({ type: 'deploy', cells })).toEqual({ ok: true });
    expect(await d.act({ type: 'ready', ready: true })).toEqual({ ok: true });
  }
  return Promise.all(devices.map((d) => d.view(inPlay)));
}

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

/**
 * Each device in turn plays a quiet move if it has one, until the game ends. A greedy table
 * captures whenever it can instead.
 */
async function playOut(
  devices: TestClient[],
  greedy = false,
  prefer: (m: Move) => boolean = (m) => m.capture === greedy,
) {
  while (server.table.state.phase === 'play') {
    const { device, view } = await mover(devices);
    const moves = view.game!.moves;
    const choice = moves.find(prefer) ?? moves[0]!;
    const { from, to, target, zig, promote } = choice;
    expect(await device.act({ type: 'move', from, to, target, zig, promote })).toEqual({
      ok: true,
    });
  }
  return Promise.all(devices.map((d) => d.view((v) => v.phase === 'ended')));
}

describe('Two devices playing Body Count', () => {
  it('only the host starts the game, and both devices then see the Draft', async () => {
    const [host, guest] = await table(2);
    expect(await guest!.act({ type: 'start' })).toMatchObject({ ok: false });
    expect(await host!.act({ type: 'start' })).toEqual({ ok: true });
    const a = (await host!.view(inDraft)).game!;
    const b = (await guest!.view(inDraft)).game!;
    expect([a.yourSeat, b.yourSeat].sort()).toEqual([0, 1]);
    expect(a.draft).toMatchObject({ budget: 30, ready: [false, false] });
    expect(b.pieces).toEqual({});
  });

  it('a device is never sent another Player’s Force before the reveal', async () => {
    const [host, guest] = await table(2);
    await host!.act({ type: 'start' });
    await guest!.view(inDraft);
    expect(await host!.act({ type: 'draft', force: { queen: 3 } })).toEqual({ ok: true });
    expect(await host!.act({ type: 'draft', force: { queen: 4 } })).toMatchObject({ ok: false });
    expect(await host!.act({ type: 'ready', ready: true })).toEqual({ ok: true });
    const seat = (await host!.view(inDraft)).game!.yourSeat!;
    const seen = await guest!.view((v) => v.game?.draft.ready[seat] === true);
    expect(seen.game!.draft.forces[seat]).toBeNull();
    expect(JSON.stringify(seen)).not.toContain('"queen":3');
    expect(
      (await host!.view((v) => v.game?.draft.ready[seat] === true)).game!.draft.forces[seat],
    ).toMatchObject({ queen: 3 });

    // The host un-Readies, changes their mind, and both ready: the Forces arrive together.
    expect(await host!.act({ type: 'ready', ready: false })).toEqual({ ok: true });
    expect(await host!.act({ type: 'draft', force: { rook: 2 } })).toEqual({ ok: true });
    expect(await host!.act({ type: 'ready', ready: true })).toEqual({ ok: true });
    expect(await guest!.act({ type: 'draft', force: { pawn: 3 } })).toEqual({ ok: true });
    expect(await guest!.act({ type: 'ready', ready: true })).toEqual({ ok: true });
    const open = (await guest!.view(inDeployment)).game!;
    expect(open.draft.forces[seat]).toMatchObject({ rook: 2, queen: 0 });
    expect(open.draft.forces[1 - seat]).toMatchObject({ pawn: 3 });
    expect(open.pieces).toEqual({});
  });

  it('a device is never sent another Player’s arrangement before the reveal', async () => {
    const [host, guest] = await table(2);
    await host!.act({ type: 'start' });
    for (const d of [host!, guest!]) {
      await d.view(inDraft);
      await d.act({ type: 'draft', force: { king: 1, pawn: 1 } });
      await d.act({ type: 'ready', ready: true });
    }
    const seat = (await host!.view(inDeployment)).game!.yourSeat!;
    const home = createBoard(2).homeCells(seat);
    const cells = { [home[0]!]: 'pawn', [home[9]!]: 'king' } as const;
    expect(await host!.act({ type: 'ready', ready: true })).toMatchObject({ ok: false });
    expect(await host!.act({ type: 'deploy', cells })).toEqual({ ok: true });
    expect(await host!.act({ type: 'ready', ready: true })).toEqual({ ok: true });
    const seen = (await guest!.view((v) => v.game?.deploy.ready[seat] === true)).game!;
    expect(seen.deploy.placed[seat]).toBeNull();
    expect(seen.pieces).toEqual({});

    const theirs = createBoard(2).homeCells(1 - seat);
    expect(await guest!.act({ type: 'deploy', cells: { [home[1]!]: 'king' } })).toMatchObject({
      ok: false,
    });
    await guest!.act({ type: 'deploy', cells: { [theirs[3]!]: 'king', [theirs[4]!]: 'pawn' } });
    await guest!.act({ type: 'ready', ready: true });
    for (const d of [host!, guest!]) {
      const { pieces } = (await d.view(inPlay)).game!;
      expect(pieces[home[0]!]).toMatchObject({ type: 'pawn', owner: seat });
      expect(pieces[home[9]!]).toMatchObject({ type: 'king', owner: seat });
      expect(pieces[theirs[3]!]).toMatchObject({ type: 'king', owner: 1 - seat });
      expect(Object.keys(pieces)).toHaveLength(4);
    }
  });

  it('once every Player is Ready both devices see the board, and one may move', async () => {
    const devices = await table(2);
    const [a, b] = (await begin(devices)).map((v) => v.game!);
    expect(Object.keys(b!.pieces)).toHaveLength(14);
    const [toMove, waiting] = a!.yourSeat === a!.turn ? [a!, b!] : [b!, a!];
    expect(toMove.moves.length).toBeGreaterThan(0);
    expect(waiting.moves).toEqual([]);
  });

  it('the server refuses an illegal move and a move out of turn', async () => {
    const devices = await table(2);
    await begin(devices);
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

  it('a full game of quiet moves runs through Sudden Death and ends with a ranking', async () => {
    const devices = await table(2);
    await begin(devices);
    const [end] = await playOut(devices);
    // Nobody scores, so the tie at Round 25 is played on for five more and then shared.
    expect(end!.game).toMatchObject({ round: 30, suddenDeath: 5 });
    expect(end!.game?.result).toEqual({ reason: 'suddenDeath', winners: [0, 1] });
    expect(end!.game?.ranking).toHaveLength(2);
    const anyMove = { type: 'move', from: '1,0', to: '2,2' } as const;
    expect(await devices[0]!.act(anyMove)).toMatchObject({ ok: false });
  });
});

describe.each([2, 3, 4, 5])('%i devices playing the Hill Modes', (players) => {
  const hill = new Set(
    createBoard(players)
      .cells.filter((c) => c.hill)
      .map((c) => c.id),
  );
  /** Onto the Hill whenever a move gets there, and never back off it. */
  const climb = (m: Move) => hill.has(m.to) && !hill.has(m.from);

  it('King of the Hill scores the Hill, and every device sees who is on it', async () => {
    const devices = await table(players, 1, { mode: 'kingOfTheHill', roundLimit: 12 });
    const [first] = await begin(devices);
    expect(first!.game!.onHill).toEqual(Array(players).fill(0));
    const ends = await playOut(devices, false, climb);
    const { result, scores, onHill } = ends[0]!.game!;
    expect(scores.reduce((a, b) => a + b)).toBeGreaterThan(0);
    expect(onHill!.reduce((a, b) => a + b)).toBeGreaterThan(0);
    for (const v of ends) expect(v.game).toMatchObject({ result, scores, onHill });
  });

  it('Last Man on the Hill scores nothing and is won on the Hill', async () => {
    const devices = await table(players, 1, { mode: 'lastManOnTheHill', roundLimit: 6 });
    await begin(devices);
    const ends = await playOut(devices, false, climb);
    const { result, scores } = ends[0]!.game!;
    expect(scores).toEqual(Array(players).fill(0));
    expect(result).toMatchObject({ reason: 'mode', why: expect.stringMatching(/Hill/) });
    for (const v of ends) expect(v.game!.result).toEqual(result);
  });
});

describe.each([2, 3, 4, 6])('%i devices playing Territories', (players) => {
  it('every device sees who owns each Region, and the Regions are scored', async () => {
    const devices = await table(players, 1, { mode: 'territories', roundLimit: 4 });
    const [first] = await begin(devices);
    const regions = createBoard(players).regions;
    expect(first!.game!.owners).toEqual(regions.map((r) => r.home));
    const ends = await playOut(devices);
    const { result, scores, owners } = ends[0]!.game!;
    expect(owners).toHaveLength(regions.length);
    // Nobody left home for long, so everyone scored their own Region every turn.
    expect(Math.min(...scores)).toBeGreaterThan(0);
    for (const v of ends) expect(v.game).toMatchObject({ result, scores, owners });
  });
});

describe.each([2, 3, 5])('%i devices playing Reverse Capture the Flag', (players) => {
  it('no device may be Ready without a king', async () => {
    const devices = await table(players, 1, { mode: 'reverseCaptureTheFlag', roundLimit: 3 });
    expect(await devices[0]!.act({ type: 'start' })).toEqual({ ok: true });
    const drafting = await devices[1]!.view(inDraft);
    expect(drafting.draftBlocked).toMatch(/one piece/);
    await devices[1]!.act({ type: 'draft', force: { pawn: 2 } });
    expect(await devices[1]!.act({ type: 'ready', ready: true })).toEqual({
      ok: false,
      error: 'Draft at least 1 king before you are Ready',
    });
    expect((await devices[1]!.view((v) => /king/.test(v.draftBlocked ?? ''))).phase).toBe('draft');
  });

  it('a quiet game is decided on the kings, with nothing scored', async () => {
    const devices = await table(players, 1, { mode: 'reverseCaptureTheFlag', roundLimit: 3 });
    const [first] = await begin(devices);
    expect(first!.game!.kingRows).toHaveLength(players);
    const ends = await playOut(devices);
    const { result, scores } = ends[0]!.game!;
    expect(scores).toEqual(Array(players).fill(0));
    expect(result!.reason).toBe('mode');
    expect(result!.winners.length).toBeGreaterThan(0);
    for (const v of ends) expect(v.game!.result).toEqual(result);
  });
});

describe.each([2, 4, 6])('%i devices playing Classic Chess', (players) => {
  it('a game of captures ends for every device alike, with the fallen off the board', async () => {
    const devices = await table(players, 1, { mode: 'classicChess', roundLimit: 12 });
    const [first] = await begin(devices);
    expect(first!.game!.inCheck).toEqual(Array(players).fill(false));
    const ends = await playOut(devices, true);
    const { result, scores, eliminated, pieces, ranking } = ends[0]!.game!;
    expect(scores).toEqual(Array(players).fill(0));
    expect(result!.winners.length).toBeGreaterThan(0);
    for (const piece of Object.values(pieces)) expect(eliminated[piece.owner]).toBe(false);
    for (const v of ends) expect(v.game).toMatchObject({ result, eliminated, ranking });
  });
});

describe.each([2, 3, 4, 6])('%i devices capturing whenever they can', (players) => {
  it('the game ends for every device with the same result, and every Target shown', async () => {
    const devices = await table(players);
    await begin(devices);
    const ends = await playOut(devices, true);
    const { result, ranking, scores } = ends[0]!.game!;
    expect(result).not.toBeNull();
    expect(ranking).toHaveLength(players);
    expect(Math.max(...scores)).toBeGreaterThan(0);
    const steered = Object.values(server.table.state.game!.pieces).filter(
      (p) => p.target !== undefined,
    );
    for (const end of ends) {
      expect(end.game).toMatchObject({ result, ranking });
      const shown = Object.values(end.game!.pieces).filter((p) => p.target !== undefined);
      expect(shown).toHaveLength(steered.length);
    }
  });
});

describe('Four devices playing Body Count', () => {
  it('each device is dealt its own seat on the 14×14 board', async () => {
    const devices = await table(4);
    const views = await begin(devices);
    expect(views.map((v) => v.game!.yourSeat).sort()).toEqual([0, 1, 2, 3]);
    expect(Object.keys(views[0]!.game!.pieces)).toHaveLength(28);
    expect(views.filter((v) => v.game!.moves.length > 0)).toHaveLength(1);
  });

  it('a full game of quiet moves ends with every device on the same result and ranking', async () => {
    const devices = await table(4);
    await begin(devices);
    const ends = await playOut(devices);
    expect(ends[0]!.game?.round).toBe(30);
    expect(ends[0]!.game?.result).toEqual({ reason: 'suddenDeath', winners: [0, 1, 2, 3] });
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

describe.each([3, 5, 6])('%i devices playing Body Count on the hexagon board', (players) => {
  it('each device is dealt its own seat and force', async () => {
    const devices = await table(players);
    const views = await begin(devices);
    expect(views.map((v) => v.game!.yourSeat).sort()).toEqual(
      Array.from({ length: players }, (_, seat) => seat),
    );
    expect(Object.keys(views[0]!.game!.pieces)).toHaveLength(players * 7);
  });

  it('a full game of quiet moves ends with every device on the same result and ranking', async () => {
    const devices = await table(players);
    await begin(devices);
    const ends = await playOut(devices);
    expect(ends[0]!.game?.round).toBe(30);
    expect(ends[0]!.game?.result?.winners).toHaveLength(players);
    expect(ends[0]!.game?.ranking).toHaveLength(players);
    for (const end of ends) expect(end.game?.ranking).toEqual(ends[0]!.game?.ranking);
  });

  it('a steered pawn’s Lane reaches its owner’s device and no other', async () => {
    const devices = await table(players);
    await begin(devices);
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
