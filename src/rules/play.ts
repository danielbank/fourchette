/** Starting a game, taking turns, scoring and ending. */
import type { Board, Seat } from './board.ts';
import { createBoard } from './boards.ts';
import { RuleError } from './errors.ts';
import { movesFrom, type Move, type PieceType } from './movement.ts';
import { COSTS } from './types.ts';
import type { Game, GameState, PlayerId, Standing } from './types.ts';

/** The fixed force each Player gets until there is a Draft: a chess set, in chess order. */
const BACK_ROW: PieceType[] = [
  'rook',
  'knight',
  'bishop',
  'queen',
  'king',
  'bishop',
  'knight',
  'rook',
];

/** Player counts a game can be started with so far. */
const PLAYABLE = [2];

/** Why the host cannot start yet, or null if they can. */
export function startBlocked(g: GameState): string | null {
  if (g.players.length < 2) return 'Two Players are needed to start';
  if (!PLAYABLE.includes(g.players.length))
    return `Games for ${g.players.length} Players are not built yet`;
  return null;
}

export function boardOf(g: GameState): Board {
  return createBoard(g.game?.seats.length ?? g.players.length);
}

export function start(g: GameState, actor: PlayerId): void {
  if (g.phase !== 'lobby') throw new RuleError('The game has already started');
  if (actor !== g.hostId) throw new RuleError('Only the host can start the game');
  const blocked = startBlocked(g);
  if (blocked) throw new RuleError(blocked);

  const seats = g.players.map((p) => p.id);
  const board = createBoard(seats.length);
  const game: Game = {
    seats,
    pieces: {},
    turn: 0,
    first: 0,
    round: 1,
    scores: seats.map(() => 0),
    lastMove: null,
    ranking: null,
  };
  seats.forEach((_, seat) => {
    board.homeCells(seat).forEach((cell, i) => {
      game.pieces[cell] = { type: BACK_ROW[i] ?? 'pawn', owner: seat };
    });
  });
  g.game = game;
  g.phase = 'play';
}

/** Every legal move for the seat whose turn it is. */
export function legalMoves(g: GameState): Move[] {
  const { game } = g;
  if (g.phase !== 'play' || !game) return [];
  const board = boardOf(g);
  const moves: Move[] = [];
  for (const [cell, piece] of Object.entries(game.pieces)) {
    if (piece.owner !== game.turn) continue;
    for (const move of movesFrom(board, game, cell)) {
      // No piece may be captured in the first Round.
      if (move.capture && game.round === 1) continue;
      moves.push(move);
    }
  }
  return moves;
}

export function move(g: GameState, actor: PlayerId, from: string, to: string): void {
  const { game } = g;
  if (g.phase !== 'play' || !game) throw new RuleError('There is no game being played');
  if (game.seats[game.turn] !== actor) throw new RuleError('It is not your turn');
  const chosen = legalMoves(g).find((m) => m.from === from && m.to === to);
  if (!chosen) throw new RuleError('That move is not legal');

  const piece = game.pieces[from]!;
  const taken = game.pieces[to];
  // Body Count: a capture scores the captured piece's cost.
  if (taken) game.scores[game.turn]! += COSTS[taken.type];
  delete game.pieces[from];
  game.pieces[to] = piece.type === 'pawn' ? { ...piece, moved: true } : piece;
  game.lastMove = { from, to };
  endTurn(g, game);
}

function endTurn(g: GameState, game: Game): void {
  game.turn = (game.turn + 1) % game.seats.length;
  if (game.turn !== game.first) return;
  if (game.round >= g.settings.roundLimit) {
    game.ranking = rank(game.scores);
    g.phase = 'ended';
    return;
  }
  game.round += 1;
}

/** Best score first; Players level on score share a rank. */
function rank(scores: number[]): Standing[] {
  const order = scores
    .map((score, seat): { seat: Seat; score: number } => ({ seat, score }))
    .sort((a, b) => b.score - a.score || a.seat - b.seat);
  return order.map((s) => ({ ...s, rank: 1 + order.findIndex((o) => o.score === s.score) }));
}

export function toLobby(g: GameState, actor: PlayerId): void {
  if (g.phase !== 'ended') throw new RuleError('The game is not over');
  if (actor !== g.hostId) throw new RuleError('Only the host can go back to the lobby');
  g.phase = 'lobby';
  g.game = null;
}
