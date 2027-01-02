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

/** Two devices at a table with these Settings; the first is the host. */
async function table(settings: Partial<Settings>) {
  server = await startServer({ seed: 1, settings: { mode: 'bodyCount', ...settings } });
  const devices: TestClient[] = [];
  for (let i = 0; i < 2; i++) {
    const c = await connect(server.url, `token-${i}`);
    clients.push(c);
    devices.push(c);
    await c.act({ type: 'join', name: `P${i}`, colour: COLOURS[i]! });
  }
  return devices;
}

const inPhase = (phase: PlayerView['phase']) => (v: PlayerView) => v.phase === phase;
const count = (v: PlayerView) => Object.keys(v.game!.pieces).length;

describe('The server keeps the Clocks', () => {
  it('a Setup Timer nobody answers carries the table through the Draft and the Deployment', async () => {
    const [host, guest] = await table({ setupTimer: 120 });
    const began = Date.now();
    await host!.act({ type: 'start' });
    const draft = await guest!.view(inPhase('draft'));
    expect(draft.deadline! - draft.now).toBeGreaterThan(0);
    expect(draft.deadline! - draft.now).toBeLessThanOrEqual(120);

    // Nobody does anything: each device is told when the Draft closes, and then the Deployment.
    const deploy = await guest!.view(inPhase('deploy'));
    expect(deploy.game!.draft.forces.map((f) => f!.pawn)).toEqual([16, 16]);
    expect(deploy.deadline).toBe(draft.deadline! + 120);
    const play = await Promise.all([host!, guest!].map((d) => d.view(inPhase('play'))));
    expect(play.map(count)).toEqual([32, 32]);
    expect(Date.now() - began).toBeGreaterThanOrEqual(240);
    expect(play[0]!.deadline).toBeNull();
  });

  it('a Fixed Clock moves for a Player who does not, and the other device sees it', async () => {
    const [host, guest] = await table({ setupTimer: 50, clock: { kind: 'fixed', ms: 100 } });
    await host!.act({ type: 'start' });
    const first = await guest!.view(inPhase('play'));
    expect(first.deadline).toBe(first.game!.turnStarted! + 100);
    const second = await guest!.view((v) => v.game?.plies === 1);
    expect(second.game!.turn).not.toBe(first.game!.turn);
    expect(second.game!.turnStarted).toBe(first.deadline);
    await host!.view((v) => v.game?.plies === 2);
  });

  it('an empty bank puts its Player out and ends a game of two', async () => {
    const [host, guest] = await table({ setupTimer: 50, clock: { kind: 'bank', ms: 100 } });
    await host!.act({ type: 'start' });
    const play = await guest!.view(inPhase('play'));
    const slow = play.game!.turn;
    expect(play.game!.banks).toEqual([100, 100]);
    const ended = await host!.view(inPhase('ended'));
    expect(ended.game!.banks![slow]).toBe(0);
    expect(ended.game!.outOrder).toEqual([slow]);
    expect(Object.values(ended.game!.pieces).some((p) => p.owner === slow)).toBe(false);
    expect(ended.deadline).toBeNull();
  });

  it('a move made in time is charged to the bank by the server’s own time', async () => {
    const [host, guest] = await table({ setupTimer: 50, clock: { kind: 'bank', ms: 60_000 } });
    await host!.act({ type: 'start' });
    const views = await Promise.all([host!, guest!].map((d) => d.view(inPhase('play'))));
    const i = views.findIndex((v) => v.game!.yourSeat === v.game!.turn);
    const { from, to, target, zig, promote } = views[i]!.game!.moves[0]!;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(await [host!, guest!][i]!.act({ type: 'move', from, to, target, zig, promote })).toEqual(
      { ok: true },
    );
    const after = await guest!.view((v) => v.game?.plies === 1);
    const bank = after.game!.banks![views[i]!.game!.turn]!;
    expect(bank).toBeLessThanOrEqual(60_000 - 25);
    expect(bank).toBeGreaterThan(59_000);
  });
});
