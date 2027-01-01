import { describe, expect, it } from 'vitest';
import {
  autoDeployment,
  createBoard,
  legalMoves,
  viewFor,
  type Action,
  type Force,
  type GameState,
  type PieceType,
} from './index.ts';
import { act, lobby, sq } from './testing.ts';

type Step = [string, Action];
const buy = (seat: number, force: Partial<Force>): Step => [`p${seat}`, { type: 'draft', force }];
const ready = (seat: number, on = true): Step => [`p${seat}`, { type: 'ready', ready: on }];
const deploy = (seat: number, cells: Record<string, PieceType>): Step => [
  `p${seat}`,
  { type: 'deploy', cells },
];

/** Every Player has drafted this Force and is deploying. Player pn sits at seat n. */
function deploying(players: number, force: Partial<Force> = { king: 1, bishop: 1, pawn: 2 }) {
  let g = act(lobby(players), ['p0', { type: 'start' }]);
  g = { ...g, game: { ...g.game!, seats: g.players.map((p) => p.id), first: 0, turn: 0 } };
  for (let s = 0; s < players; s++) g = act(g, buy(s, force), ready(s));
  return g;
}
/** The rest of the table deploys as it would be deployed for them, and readies. */
function othersReady(g: GameState, but: number): GameState {
  const board = createBoard(g.game!.seats.length);
  g.game!.seats.forEach((_, s) => {
    if (s === but) return;
    g = act(g, deploy(s, autoDeployment(board, s, g.game!.draft.forces[s]!)), ready(s));
  });
  return g;
}
const hex = (q: number, r: number) => `${q},${r}`;

describe('Opening the Deployment', () => {
  it('when the last Player readies their Force, every Force is revealed and the homes are empty', () => {
    const g = deploying(3);
    expect(g.phase).toBe('deploy');
    expect(g.game!.pieces).toEqual({});
    expect(g.game!.deploy.ready).toEqual([false, false, false]);
    expect(viewFor(g, 'p2').game!.draft.forces.map((f) => f?.bishop)).toEqual([1, 1, 1]);
    expect(viewFor(g, 'p0').game!.moves).toEqual([]);
  });
});

describe('Deploying a Force', () => {
  it('any piece can be placed on any cell of the Player’s own home', () => {
    // Pawns on the Back Row, the king and a bishop on the row in front.
    const g = act(
      deploying(2),
      deploy(0, {
        [sq(0, 0)]: 'pawn',
        [sq(7, 0)]: 'pawn',
        [sq(3, 1)]: 'king',
        [sq(4, 1)]: 'bishop',
      }),
    );
    expect(g.game!.deploy.placed[0]).toEqual({
      [sq(0, 0)]: 'pawn',
      [sq(7, 0)]: 'pawn',
      [sq(3, 1)]: 'king',
      [sq(4, 1)]: 'bishop',
    });
    const board = createBoard(2);
    for (const cell of board.homeCells(0)) {
      for (const piece of ['pawn', 'bishop', 'king'] as const) {
        expect(() => act(deploying(2), deploy(0, { [cell]: piece }))).not.toThrow();
      }
    }
  });

  it('a piece cannot be placed anywhere else', () => {
    const g = deploying(2);
    expect(() => act(g, deploy(0, { [sq(3, 2)]: 'pawn' }))).toThrow(/home/i);
    expect(() => act(g, deploy(0, { [sq(3, 7)]: 'pawn' }))).toThrow(/home/i);
    expect(() => act(g, deploy(0, { nowhere: 'pawn' }))).toThrow(/home/i);
    // On the hexagon the corner cells between two homes belong to nobody.
    const six = deploying(6, { king: 1, pawn: 2 });
    expect(() => act(six, deploy(0, { [hex(-6, 6)]: 'king' }))).toThrow(/home/i);
    expect(() => act(six, deploy(0, { [hex(-5, 6)]: 'king' }))).not.toThrow();
  });

  it('only pieces of the Player’s Force can be placed', () => {
    const g = deploying(2);
    expect(() => act(g, deploy(0, { [sq(0, 0)]: 'queen' }))).toThrow(/force/i);
    expect(() =>
      act(g, deploy(0, { [sq(0, 0)]: 'pawn', [sq(1, 0)]: 'pawn', [sq(2, 0)]: 'pawn' })),
    ).toThrow(/force/i);
    expect(() => act(g, deploy(0, { [sq(0, 0)]: 'dragon' as never }))).toThrow();
    expect(() => act(g, ['p0', { type: 'deploy', cells: null as never }])).toThrow();
  });

  it('an arrangement can be changed piece by piece: moved, swapped or taken back', () => {
    let g = act(deploying(2), deploy(0, { [sq(0, 0)]: 'king', [sq(1, 0)]: 'pawn' }));
    g = act(g, deploy(0, { [sq(0, 0)]: 'pawn', [sq(1, 0)]: 'king' }));
    g = act(g, deploy(0, { [sq(5, 1)]: 'king' }));
    expect(g.game!.deploy.placed[0]).toEqual({ [sq(5, 1)]: 'king' });
  });

  it('only a seated Player deploys, and only during the Deployment', () => {
    expect(() => act(deploying(2), ['stranger', { type: 'deploy', cells: {} }])).toThrow();
    const drafting = act(lobby(2), ['p0', { type: 'start' }]);
    expect(() => act(drafting, ['p0', { type: 'deploy', cells: {} }])).toThrow(/deployment/i);
  });
});

describe('Ready to deploy', () => {
  const all = {
    [sq(0, 0)]: 'pawn',
    [sq(1, 0)]: 'pawn',
    [sq(3, 1)]: 'king',
    [sq(4, 1)]: 'bishop',
  } as const;

  it('Ready is unavailable while any piece is unplaced', () => {
    const g = deploying(2);
    expect(() => act(g, ready(0))).toThrow(/place/i);
    const most = act(
      g,
      deploy(0, { [sq(0, 0)]: 'pawn', [sq(3, 1)]: 'king', [sq(4, 1)]: 'bishop' }),
    );
    expect(() => act(most, ready(0))).toThrow(/place/i);
    expect(act(g, deploy(0, all), ready(0)).game!.deploy.ready).toEqual([true, false]);
  });

  it('a Ready Player cannot rearrange until they un-Ready, which they may until the last Player readies', () => {
    let g = act(deploying(2), deploy(0, all), ready(0));
    expect(() => act(g, deploy(0, {}))).toThrow(/ready/i);
    g = act(
      g,
      ready(0, false),
      deploy(0, { ...all, [sq(0, 0)]: 'king', [sq(3, 1)]: 'pawn' }),
      ready(0),
    );
    expect(g.phase).toBe('deploy');
    g = othersReady(g, 0);
    expect(g.phase).toBe('play');
    expect(() => act(g, ready(0, false))).toThrow();
    expect(() => act(g, deploy(0, all))).toThrow(/deployment/i);
  });
});

describe('What the Deployment shows', () => {
  const mine = { [sq(2, 0)]: 'king', [sq(6, 1)]: 'bishop' } as const;
  const g = act(
    deploying(3, { king: 1, bishop: 1 }),
    deploy(0, { [hex(-3, 6)]: 'king' }),
    deploy(1, {}),
  );

  it('a Player sees their own arrangement and who is Ready', () => {
    const view = viewFor(
      act(g, deploy(0, { [hex(-3, 6)]: 'king', [hex(0, 5)]: 'bishop' }), ready(0)),
      'p0',
    );
    expect(view.game!.deploy.placed[0]).toEqual({ [hex(-3, 6)]: 'king', [hex(0, 5)]: 'bishop' });
    expect(view.game!.deploy.ready).toEqual([true, false, false]);
  });

  it('arrangements are hidden from other Players until all are revealed', () => {
    const theirs = viewFor(g, 'p1').game!;
    expect(theirs.deploy.placed).toEqual([null, {}, null]);
    expect(theirs.pieces).toEqual({});
    expect(JSON.stringify(theirs)).not.toContain(hex(-3, 6));
    expect(viewFor(g, 'watching').game!.deploy.placed).toEqual([null, null, null]);
  });

  it('when the last Player readies, every arrangement goes onto the board for everyone', () => {
    let two = act(deploying(2, { king: 1, bishop: 1 }), deploy(0, mine), ready(0));
    expect(viewFor(two, 'p1').game!.pieces).toEqual({});
    two = othersReady(two, 0);
    expect(two.phase).toBe('play');
    for (const viewer of ['p0', 'p1']) {
      const { pieces } = viewFor(two, viewer).game!;
      expect(pieces[sq(2, 0)]).toMatchObject({ type: 'king', owner: 0 });
      expect(pieces[sq(6, 1)]).toMatchObject({ type: 'bishop', owner: 0 });
      expect(Object.values(pieces).filter((p) => p.owner === 1)).toHaveLength(2);
    }
    expect(two.game).toMatchObject({ turn: 0, round: 1 });
  });
});

describe('Pawns deployed out of their row', () => {
  it('a pawn deployed on the Back Row still has its double first step', () => {
    let g = act(
      deploying(2, { king: 1, pawn: 1 }),
      deploy(0, { [sq(2, 0)]: 'pawn', [sq(7, 1)]: 'king' }),
      ready(0),
    );
    g = othersReady(g, 0);
    const steps = legalMoves(g)
      .filter((m) => m.from === sq(2, 0))
      .map((m) => m.to);
    expect(steps).toEqual([sq(2, 1), sq(2, 2)]);
    // And once it has moved, it has not.
    g = act(g, ['p0', { type: 'move', from: sq(2, 0), to: sq(2, 1) }]);
    g = { ...g, game: { ...g.game!, turn: 0 } };
    expect(
      legalMoves(g)
        .filter((m) => m.from === sq(2, 1))
        .map((m) => m.to),
    ).toEqual([sq(2, 2)]);
  });

  it('on the hexagon board too, along whichever Lane it takes', () => {
    let g = act(
      deploying(6, { king: 1, pawn: 1 }),
      deploy(0, { [hex(-3, 6)]: 'pawn', [hex(-1, 5)]: 'king' }),
      ready(0),
    );
    g = othersReady(g, 0);
    const moves = legalMoves(g).filter((m) => m.from === hex(-3, 6));
    const along = (target: number) => moves.filter((m) => m.target === target).map((m) => m.to);
    expect(along(2)).toEqual([hex(-3, 5), hex(-3, 4)]);
    expect(along(4)).toEqual([hex(-2, 5), hex(-1, 4)]);
  });
});

describe('Deployment done for a Player', () => {
  it('puts pawns on the frontmost free cells and the rest on the rearmost, every piece on its home', () => {
    for (const players of [2, 3, 4, 5, 6]) {
      const board = createBoard(players);
      const cells = autoDeployment(board, 1, {
        pawn: 3,
        knight: 0,
        bishop: 0,
        rook: 1,
        queen: 0,
        king: 1,
      });
      expect(Object.values(cells).sort()).toEqual(['king', 'pawn', 'pawn', 'pawn', 'rook']);
      for (const [cell, type] of Object.entries(cells)) {
        expect(board.cell(cell)).toMatchObject({ home: 1, backRow: type !== 'pawn' });
      }
    }
  });

  it('pieces that do not fit their row spill onto the other', () => {
    const board = createBoard(2);
    const none = { pawn: 0, knight: 0, bishop: 0, rook: 0, queen: 0, king: 0 };
    expect(Object.keys(autoDeployment(board, 0, { ...none, pawn: 16 }))).toHaveLength(16);
    const knights = Object.keys(autoDeployment(board, 1, { ...none, knight: 10 }));
    expect(knights.filter((c) => board.cell(c)!.backRow)).toHaveLength(8);
    expect(knights).toHaveLength(10);
  });
});
