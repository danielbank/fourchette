/** Starting a game, taking turns, scoring and ending. */
import type { Board, Seat } from './board.ts';
import { createBoard } from './boards.ts';
import { openDeployment, reveal } from './deploy.ts';
import { defaultBudget, emptyForce, forceCap, openDraft } from './draft.ts';
import { RuleError } from './errors.ts';
import { laneOf, movesFrom, pawnOn, PROMOTIONS, type Move, type Piece } from './movement.ts';
import { pick, shuffle } from './rng.ts';
import { attacked, lastKing } from './check.ts';
import { kingMaximum, kingMinimum, kingPromotion, MODES, type Mode } from './modes.ts';
import { AUTO_PLAY_LIMIT, SUDDEN_DEATH_ROUNDS } from './types.ts';
import type { Clock, Game, GameState, PlayerId, Result, Standing } from './types.ts';

/** Why the host cannot start yet, or null if they can. */
export function startBlocked(g: GameState): string | null {
  if (g.players.length < 2) return 'Two Players are needed to start';
  // The pieces every Force must hold have to fit the Budget and the home.
  const board = createBoard(g.players.length);
  const kings = kingMinimum(g.settings);
  if (kings * board.costs.king > (g.settings.budget ?? defaultBudget(g.players.length)))
    return 'The piece minimums cost more than the Budget';
  if (kings > Math.min(...g.players.map((_, seat) => forceCap(board, seat))))
    return 'The piece minimums do not fit the home';
  if (kings > (kingMaximum(g.settings) ?? Infinity))
    return 'The king minimum is more than the maximum';
  if (modeOf(g).check && kings < 1) return `${modeOf(g).name} needs a king in every Force`;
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
  g.game = {
    seats,
    pieces: {},
    draft: openDraft(g, seats),
    deploy: openDeployment(seats),
    turn: first,
    first,
    round: 1,
    scores: seats.map(() => 0),
    eliminated: seats.map(() => false),
    lastMove: null,
    plies: 0,
    lastTouch: seats.map(() => null),
    outOrder: [],
    autoPlayed: seats.map(() => 0),
    setupGrace: null,
    turnStarted: null,
    banks: bankOf(g.settings.clock, seats.length),
    owners: createBoard(seats.length).regions.map((region) => region.home),
    suddenDeath: 0,
    result: null,
    ranking: null,
  };
  g.phase = 'draft';
}

/** Every legal move for the seat whose turn it is. */
export function legalMoves(g: GameState): Move[] {
  const { game } = g;
  if (g.phase !== 'play' || !game) return [];
  const board = boardOf(g);
  const promotions = kingPromotion(g.settings) ? [...PROMOTIONS, 'king' as const] : PROMOTIONS;
  const check = modeOf(g).check === true;
  const moves: Move[] = [];
  for (const [cell, piece] of Object.entries(game.pieces)) {
    if (piece.owner !== game.turn) continue;
    for (const move of movesFrom(board, game, cell, promotions)) {
      // No piece may be captured in the first Round.
      if (move.capture && game.round === 1) continue;
      // Where there is check, a Player may never leave their last king attacked.
      if (check && !safe(board, game.pieces, move)) continue;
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
  game.autoPlayed[game.turn] = 0;
  const mode = modeOf(g);

  const board = boardOf(g);
  const taken = game.pieces[to];
  if (taken) game.scores[game.turn]! += mode.capture?.({ board, taken }) ?? 0;
  const kingless = carryOut(board, game.pieces, chosen, mode.check === true);
  if (kingless !== null) eliminate(game, kingless);
  game.lastMove = { from, to };
  game.plies += 1;
  // A Touch: a move onto a Hill cell from outside the Hill.
  if (board.cell(to)?.hill && !board.cell(from)?.hill) game.lastTouch[game.turn] = game.plies;
  eliminateEmptyHanded(game);

  // The game ends on the first of: the Mode's own rule, one Player left, the Round limit
  // (or a Sudden Death Round), and a Stalemate.
  if (decided(g, game)) return;
  if (roundOver(game) && lastRoundDecides(g, game)) return;
  startTurn(g);
}

/** Whether the game is over on the Mode's own rule, or with one Player left. */
function decided(g: GameState, game: Game): boolean {
  const declared = modeOf(g).winners?.({ game, board: boardOf(g) });
  if (declared) end(g, game, { reason: 'mode', ...declared });
  return declared != null || onePlayerLeft(g, game);
}

/**
 * Makes a move on the pieces given. Where there is check, a Player whose last king is taken is
 * out, and their other pieces leave the board with it: the seat is returned.
 */
function carryOut(board: Board, pieces: Game['pieces'], move: Move, check: boolean): Seat | null {
  const piece = pieces[move.from]!;
  const taken = pieces[move.to];
  delete pieces[move.from];
  pieces[move.to] = moved(board, piece, move);
  if (!check || taken?.type !== 'king') return null;
  if (Object.values(pieces).some((p) => p.owner === taken.owner && p.type === 'king')) return null;
  clear(pieces, taken.owner);
  return taken.owner;
}

function clear(pieces: Game['pieces'], seat: Seat): void {
  for (const [cell, piece] of Object.entries(pieces)) if (piece.owner === seat) delete pieces[cell];
}

/** Whether a move leaves its Player's last king unattacked. */
function safe(board: Board, pieces: Game['pieces'], move: Move): boolean {
  const mover = pieces[move.from]!.owner;
  const next = { ...pieces };
  carryOut(board, next, move, true);
  const king = lastKing(next, mover);
  return king === null || !attacked(board, next, king);
}

/**
 * A Player's turn starts: the Mode scores it, and may rule the game over. A Player who then
 * has pieces and no legal move is stuck, and the game is a Stalemate.
 */
export function startTurn(g: GameState): void {
  const { game } = g;
  if (g.phase !== 'play' || !game) return;
  const board = boardOf(g);
  // Mate is judged only now: the last king attacked, and no legal move. A mated Player's
  // pieces leave the board and play passes straight on, with whatever that uncovers.
  while (modeOf(g).check && mated(g, board, game)) {
    clear(game.pieces, game.turn);
    eliminate(game, game.turn);
    if (decided(g, game)) return;
    if (roundOver(game) && lastRoundDecides(g, game)) return;
  }
  const ruled = modeOf(g).turnStart?.({ game, board, seat: game.turn });
  if (ruled) return end(g, game, { reason: 'mode', ...ruled });
  if (legalMoves(g).length === 0)
    end(g, game, { reason: 'stalemate', winners: [], stuck: game.turn });
}

/** With a banked Clock every seat starts with the whole bank. */
function bankOf(clock: Clock, seats: number): number[] | null {
  return clock.kind === 'bank' ? Array.from({ length: seats }, () => clock.ms) : null;
}

/** The Player whose turn it is goes out: their pieces leave the board, and play passes on. */
export function forfeitTurn(g: GameState): void {
  const { game } = g;
  if (g.phase !== 'play' || !game) return;
  clear(game.pieces, game.turn);
  eliminate(game, game.turn);
  if (decided(g, game)) return;
  if (roundOver(game) && lastRoundDecides(g, game)) return;
  startTurn(g);
}

/** A legal move is made for the Player whose turn it is, picked at random. */
export function autoMove(g: GameState): void {
  const { game } = g;
  if (g.phase !== 'play' || !game) return;
  const seat = game.turn;
  const moves = legalMoves(g);
  const chosen = moves[pick(g, moves.length)];
  if (!chosen) return;
  const played = (game.autoPlayed[seat] ?? 0) + 1;
  move(g, game.seats[seat]!, chosen);
  game.autoPlayed[seat] = played;
  // Too many in a row, and the Player is removed as if they had resigned.
  if (played >= AUTO_PLAY_LIMIT && g.phase === 'play' && !game.eliminated[seat]) leave(g, seat);
}

/**
 * A Player leaves the game, however it came about: Eliminated, their pieces removed and scoring
 * for nobody, their score kept. Before play there is nothing of theirs to remove, and the
 * others go on without them.
 */
export function leave(g: GameState, seat: Seat): void {
  const { game } = g;
  if (!game) return;
  if (g.phase === 'play') {
    if (game.turn === seat) return forfeitTurn(g);
    clear(game.pieces, seat);
    eliminate(game, seat);
    decided(g, game);
    return;
  }
  eliminate(game, seat);
  game.draft.forces[seat] = emptyForce();
  game.draft.ready[seat] = true;
  game.deploy.placed[seat] = {};
  game.deploy.ready[seat] = true;
  if (onePlayerLeft(g, game)) return;
  // If they were the last to be waited on, the step ends as if they had readied.
  if (g.phase === 'draft' && game.draft.ready.every(Boolean)) g.phase = 'deploy';
  else if (g.phase === 'deploy' && game.deploy.ready.every(Boolean)) {
    reveal(g, game);
    beginPlay(g);
  }
}

/** Play begins with the first Player still in the game. */
export function beginPlay(g: GameState): void {
  const { game } = g;
  if (g.phase !== 'play' || !game) return;
  while (game.eliminated[game.turn]) game.turn = (game.turn + 1) % game.seats.length;
  startTurn(g);
}

function mated(g: GameState, board: Board, game: Game): boolean {
  const king = lastKing(game.pieces, game.turn);
  return king !== null && attacked(board, game.pieces, king) && legalMoves(g).length === 0;
}

const modeOf = (g: GameState): Mode => MODES[g.settings.mode];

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

/** A Player with no pieces left is Eliminated. */
function eliminateEmptyHanded(game: Game): void {
  const holding = new Set(Object.values(game.pieces).map((p) => p.owner));
  game.seats.forEach((_, seat) => {
    if (!holding.has(seat)) eliminate(game, seat);
  });
}

/** A Player goes out, once: they keep their score, and their Regions become unowned. */
function eliminate(game: Game, seat: Seat): void {
  if (game.eliminated[seat]) return;
  game.eliminated[seat] = true;
  game.outOrder.push(seat);
  game.owners = game.owners.map((owner) => (owner === seat ? null : owner));
}

/** The seats with the best score. */
function leaders(scores: number[]): Seat[] {
  const best = Math.max(...scores);
  return scores.flatMap((score, seat) => (score === best ? [seat] : []));
}

/**
 * With one Player left the game is over. The survivor is credited the Rounds that will not
 * be played, as the Mode values them, and the scores are compared: level Players share the win.
 */
function onePlayerLeft(g: GameState, game: Game): boolean {
  const alive = game.eliminated.flatMap((out, seat) => (out ? [] : [seat]));
  if (alive.length > 1) return false;
  const [seat] = alive;
  if (seat !== undefined) {
    const roundsLeft = Math.max(0, (g.settings.roundLimit ?? game.round) - game.round);
    game.scores[seat]! +=
      modeOf(g).survivorCredit?.({ game, board: boardOf(g), seat, roundsLeft }) ?? 0;
  }
  const tied = leaders(game.scores);
  const settled = tied.length > 1 && modeOf(g).breakTie?.({ game, board: boardOf(g), tied });
  if (settled) end(g, game, { reason: 'mode', ...settled });
  else end(g, game, { reason: 'lastPlayer', winners: tied });
  return true;
}

/**
 * Play passes clockwise to the next seat still in the game. A Round is one pass: it is over
 * when play comes back round to the first seat, whether or not that Player is still in.
 */
function roundOver(game: Game): boolean {
  const seats = game.seats.length;
  let passed = false;
  let next = game.turn;
  do {
    next = (next + 1) % seats;
    if (next === game.first) passed = true;
  } while (game.eliminated[next]);
  game.turn = next;
  return passed;
}

/**
 * A Round has just been played out. Before the Round limit the next one begins. At the limit,
 * and after each Sudden Death Round, a Player leading alone wins; a tie for first plays one
 * more Round, and after the last of those the tied Players share the win.
 */
function lastRoundDecides(g: GameState, game: Game): boolean {
  const extra = game.suddenDeath > 0;
  if (!extra && game.round < (g.settings.roundLimit ?? Infinity)) {
    game.round += 1;
    return false;
  }
  const reason = extra ? 'suddenDeath' : 'roundLimit';
  const tied = leaders(game.scores);
  if (tied.length === 1) return (end(g, game, { reason, winners: tied }), true);
  const settled = modeOf(g).breakTie?.({ game, board: boardOf(g), tied });
  if (settled) return (end(g, game, { reason: 'mode', ...settled }), true);
  if (game.suddenDeath >= SUDDEN_DEATH_ROUNDS)
    return (end(g, game, { reason, winners: tied }), true);
  game.suddenDeath += 1;
  game.round += 1;
  return false;
}

function end(g: GameState, game: Game, result: Result): void {
  game.result = result;
  const standing = modeOf(g).standing;
  const board = boardOf(g);
  const keys = game.scores.map((score, seat) => standing?.({ game, board, seat }) ?? score);
  game.ranking = rank(game.scores, keys, result);
  g.phase = 'ended';
}

/**
 * The winners first, then the rest by score, or by the Mode's own standing where it has one;
 * Players level on it share a rank. A Stalemate is a draw for the whole table: nobody is
 * ranked above anybody.
 */
function rank(scores: number[], keys: number[], result: Result): Standing[] {
  const won = (seat: Seat) => result.winners.includes(seat);
  const key = (seat: Seat) => keys[seat] ?? 0;
  const order = scores
    .map((score, seat): { seat: Seat; score: number } => ({ seat, score }))
    .sort((a, b) => +won(b.seat) - +won(a.seat) || key(b.seat) - key(a.seat) || a.seat - b.seat);
  return order.map((s) => {
    const level = (o: { seat: Seat; score: number }) =>
      result.reason === 'stalemate' ||
      (won(o.seat) === won(s.seat) && (won(s.seat) || key(o.seat) === key(s.seat)));
    return { ...s, rank: 1 + order.findIndex(level) };
  });
}

export function toLobby(g: GameState, actor: PlayerId): void {
  if (g.phase !== 'ended') throw new RuleError('The game is not over');
  if (actor !== g.hostId) throw new RuleError('Only the host can go back to the lobby');
  g.phase = 'lobby';
  g.game = null;
}
