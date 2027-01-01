import { afterEach, describe, expect, it } from 'vitest';
import { startServer, type RunningServer } from './app.ts';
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

async function table() {
  server = await startServer();
  const ada = await device('token-ada');
  const ben = await device('token-ben');
  await ada.act({ type: 'join', name: 'Ada', colour: 'red' });
  await ben.act({ type: 'join', name: 'Ben', colour: 'blue' });
  return { ada, ben };
}

describe('Two devices playing Body Count', () => {
  it('only the host starts the game, and both devices then see the board', async () => {
    const { ada, ben } = await table();
    expect(await ben.act({ type: 'start' })).toMatchObject({ ok: false });
    expect(await ada.act({ type: 'start' })).toEqual({ ok: true });
    const a = await ada.view((v) => v.phase === 'play');
    const b = await ben.view((v) => v.phase === 'play');
    expect(a.game?.yourSeat).toBe(0);
    expect(b.game?.yourSeat).toBe(1);
    expect(Object.keys(b.game?.pieces ?? {})).toHaveLength(32);
    expect(a.game?.moves).toHaveLength(20);
    expect(b.game?.moves).toEqual([]);
  });

  it('the server refuses an illegal move and a move out of turn', async () => {
    const { ada, ben } = await table();
    await ada.act({ type: 'start' });
    expect(await ben.act({ type: 'move', from: '4,6', to: '4,4' })).toEqual({
      ok: false,
      error: 'It is not your turn',
    });
    expect(await ada.act({ type: 'move', from: '0,0', to: '0,5' })).toEqual({
      ok: false,
      error: 'That move is not legal',
    });
    expect((await ada.view()).game?.turn).toBe(0);
  });

  it('a full game runs to the round limit and ends with a ranking', async () => {
    const { ada, ben } = await table();
    await ada.act({ type: 'start' });
    // Ada takes a pawn in the second round, then both shuffle knights to the limit.
    const script: [TestClient, string, string][] = [
      [ada, '4,1', '4,3'],
      [ben, '3,6', '3,4'],
      [ada, '4,3', '3,4'],
      [ben, '4,6', '4,5'],
    ];
    for (const [who, from, to] of script) {
      expect(await who.act({ type: 'move', from, to })).toEqual({ ok: true });
    }
    expect((await ada.view((v) => v.game?.round === 3)).game?.scores).toEqual([1, 0]);
    for (let round = 3; round <= 25; round++) {
      const out = round % 2 === 1;
      await ada.act({ type: 'move', from: out ? '1,0' : '2,2', to: out ? '2,2' : '1,0' });
      await ben.act({ type: 'move', from: out ? '1,7' : '2,5', to: out ? '2,5' : '1,7' });
    }
    const end = await ben.view((v) => v.phase === 'ended');
    expect(end.game?.round).toBe(25);
    expect(end.game?.ranking?.map((s) => s.rank)).toEqual([1, 2]);
    expect(end.game?.ranking?.[0]).toMatchObject({ seat: 0, score: 1 });
    expect(await ada.act({ type: 'move', from: '1,0', to: '2,2' })).toMatchObject({ ok: false });
  });
});
