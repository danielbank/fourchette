/** Starting a game, taking turns, scoring and ending. */
import type { Board, Seat } from './board.ts';
import { createBoard } from './boards.ts';
import { RuleError } from './errors.ts';
import { laneOf, movesFrom, pawnOn, type Move, type Piece, type PieceType } from './movement.ts';
import { pick, shuffle } from './rng.ts';
import type { Game, GameState, PlayerId, Standing } from './types.ts';

/**
 * The fixed force each Player gets until there is a Draft: a Back Row by the size of the home
 * (a chess set where it fits), with pawns on every cell in front.
 */
const BACK_ROWS: Record<number, PieceType[]> = {
  8: ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'],
  7: ['rook', 'knight', 'bishop', 'king', 'bishop', 'knight', 'rook'],
  5: ['knight', 'bishop', 'king', 'bishop', 'knight'],
};

/** Why the host cannot start yet, or null if they can. */
export function startBlocked(g: GameState): string | null {
  if (g.players.length < 2) return 'Two Players are needed to start';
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

  // Seats and the first Player are drawn afresh for every game.
  const seats = shuffle(
    g,
    g.players.map((p) => p.id),
  );
  const first = pick(g, seats.length);
  const board = createBoard(seats.length);
  const game: Game = {
    seats,
    pieces: {},
    turn: first,
    first,
    round: 1,
    scores: seats.map(() => 0),
    eliminated: seats.map(() => false),
    lastMove: null,
    ranking: null,
  };
  seats.forEach((_, seat) => {
    const home = board.homeCells(seat).map((id) => board.cell(id)!);
    const backRow = BACK_ROWS[home.filter((c) => c.backRow).length] ?? [];
    home.forEach((cell, i) => {
      game.pieces[cell.id] = { type: (cell.backRow && backRow[i]) || 'pawn', owner: seat };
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

export type MoveChoice = Pick<Move, 'from' | 'to' | 'target' | 'zig' | 'promote'>;

/**
 * The legal move a Player means. A pawn's first move must name its Target, and a promotion
 * the piece, unless there is only one to choose from.
 */
function chosenMove(g: GameState, choice: MoveChoice): Move {
  let options = legalMoves(g).filter((m) => m.from === choice.from && m.to === choice.to);
  if (options.length === 0) throw new RuleError('That move is not legal');
  const ASK = {
    target: 'Choose a Target for the pawn',
    zig: 'Choose which step the pawn takes first',
    promote: 'Choose a piece for the pawn to promote to',
  };
  for (const key of ['target', 'zig', 'promote'] as const) {
    if (choice[key] !== undefined) {
      options = options.filter((m) => m[key] === choice[key]);
    } else if (new Set(options.map((m) => m[key])).size > 1) {
      throw new RuleError(ASK[key]);
    }
  }
  const chosen = options[0];
  if (!chosen) throw new RuleError('That move is not legal');
  return chosen;
}

export function move(g: GameState, actor: PlayerId, choice: MoveChoice): void {
  const { game } = g;
  if (g.phase !== 'play' || !game) throw new RuleError('There is no game being played');
  if (game.seats[game.turn] !== actor) throw new RuleError('It is not your turn');
  const chosen = chosenMove(g, choice);
  const { from, to } = chosen;

  const piece = game.pieces[from]!;
  const taken = game.pieces[to];
  // Body Count: a capture scores the captured piece's cost.
  if (taken) game.scores[game.turn]! += boardOf(g).costs[taken.type];
  delete game.pieces[from];
  game.pieces[to] = moved(boardOf(g), piece, chosen);
  game.lastMove = { from, to };
  eliminateEmptyHanded(game);
  endTurn(g, game);
}

/** The piece as it stands after its move: steered, turned or promoted as the move says. */
function moved(board: Board, piece: Piece, chosen: Move): Piece {
  if (piece.type !== 'pawn') return piece;
  if (chosen.promote) return { type: chosen.promote, owner: piece.owner };
  const lane =
    laneOf(piece) ??
    board
      .lanes(piece.owner)
      .find((l) => l.target === chosen.target && (l.zig ?? null) === (chosen.zig ?? null))!;
  return pawnOn(board.advance(chosen.from, chosen.to, lane));
}

/** Outside Classic Chess, a Player with no pieces left is Eliminated. */
function eliminateEmptyHanded(game: Game): void {
  const holding = new Set(Object.values(game.pieces).map((p) => p.owner));
  game.seats.forEach((_, seat) => {
    if (!holding.has(seat)) game.eliminated[seat] = true;
  });
}

function end(g: GameState, game: Game): void {
  game.ranking = rank(game.scores);
  g.phase = 'ended';
}

/**
 * Play passes clockwise to the next seat still in the game. A Round is one pass: it is over
 * when play comes back round to the first seat, whether or not that Player is still in.
 */
function endTurn(g: GameState, game: Game): void {
  const seats = game.seats.length;
  // With one Player left the game ends on the scores as they stand.
  if (game.eliminated.filter((out) => !out).length <= 1) return end(g, game);
  let passed = false;
  let next = game.turn;
  do {
    next = (next + 1) % seats;
    if (next === game.first) passed = true;
  } while (game.eliminated[next]);
  game.turn = next;
  if (!passed) return;
  if (game.round >= g.settings.roundLimit) return end(g, game);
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
