import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer, type ServerInfo } from './app.ts';
import { connect, type TestClient } from './testing.ts';

let server: RunningServer;
const clients: TestClient[] = [];
async function device(token: string) {
  const c = await connect(server.url, token);
  clients.push(c);
  return c;
}
afterEach(async () => {
  for (const c of clients.splice(0)) c.close();
  await server?.close();
});

describe('One table per server', () => {
  it('every device sees the same player list, kept up to date', async () => {
    server = await startServer();
    const ada = await device('token-ada');
    const ben = await device('token-ben');
    const watcher = await device('token-watcher');
    expect(await ada.act({ type: 'join', name: 'Ada', colour: 'red' })).toEqual({ ok: true });
    await ben.act({ type: 'join', name: 'Ben', colour: 'blue' });
    for (const c of [ada, ben, watcher]) {
      const view = await c.view((v) => v.players.length === 2);
      expect(view.players.map((p) => p.name)).toEqual(['Ada', 'Ben']);
    }
    expect(ada.latest()?.you).not.toBeNull();
    expect(watcher.latest()?.you).toBeNull();
  });

  it('a taken name or colour is refused with the reason', async () => {
    server = await startServer();
    const ada = await device('token-ada');
    const ben = await device('token-ben');
    await ada.act({ type: 'join', name: 'Ada', colour: 'red' });
    expect(await ben.act({ type: 'join', name: 'Ada', colour: 'blue' })).toEqual({
      ok: false,
      error: 'That name is taken',
    });
    expect(await ben.act({ type: 'join', name: 'Ben', colour: 'red' })).toEqual({
      ok: false,
      error: 'That colour is taken',
    });
  });

  it('a device that reconnects with its seat token is the same Player', async () => {
    server = await startServer();
    const ada = await device('token-ada');
    await ada.act({ type: 'join', name: 'Ada', colour: 'red' });
    const before = await ada.view((v) => v.you !== null);
    ada.close();
    const again = await device('token-ada');
    const after = await again.view((v) => v.you !== null);
    expect(after.you).toBe(before.you);
    expect(after.players).toHaveLength(1);
  });

  it('tells each device the address to share', async () => {
    server = await startServer();
    const ada = await device('token-ada');
    const info = await new Promise<ServerInfo>((resolve) => {
      ada.socket.once('server', resolve);
      ada.socket.disconnect().connect();
    });
    expect(info.port).toBe(server.port);
    expect(Array.isArray(info.lanHosts)).toBe(true);
  });

  it('a malformed action is refused without crashing the server', async () => {
    server = await startServer();
    const ada = await device('token-ada');
    expect((await ada.act({ type: 'nonsense' } as never)).ok).toBe(false);
    expect((await ada.act(null as never)).ok).toBe(false);
  });

  it('serves the built client from the same port as the socket', async () => {
    const { mkdtemp, writeFile } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = await mkdtemp(join(tmpdir(), 'fourchette-client-'));
    await writeFile(join(dir, 'index.html'), '<title>Fourchette</title>');
    server = await startServer({ clientDir: dir });
    expect(await (await fetch(server.url)).text()).toContain('Fourchette');
  });
});
