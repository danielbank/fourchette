/** What must be true of every state the rules produce, and of every view made from one. */
import { createBoard, forceSize, viewFor } from '../rules/index.ts';
import type { GameState, PlayerView, Seat } from '../rules/index.ts';

/** The id of a device that never joined, to check what somebody only watching is sent. */
export const WATCHER = 'watcher';

const count = (g: GameState, seat: Seat) =>
  Object.values(g.game?.pieces ?? {}).filter((p) => p.owner === seat).length;

/** Everything wrong with a state, given the state it came from. Nothing, if the rules held. */
export function broken(before: GameState, after: GameState): string[] {
  const { game } = after;
  if (!game) return [];
  const problems: string[] = [];
  const board = createBoard(game.seats.length);
  const seats = game.seats.map((_, seat) => seat);

  // Pieces are kept by cell, so two on one cell would show as a cell that is not there, a
  // piece that appears from nowhere, or a piece gone missing when arrangements are put together.
  for (const cell of Object.keys(game.pieces)) {
    if (!board.cell(cell)) problems.push(`a piece is on ${cell}, which is not a cell of the board`);
  }
  const claimed = new Set<string>();
  for (const cell of game.deploy.placed.flatMap((cells) => Object.keys(cells))) {
    if (claimed.has(cell)) problems.push(`two arrangements place a piece on ${cell}`);
    claimed.add(cell);
  }
  const sameGame = before.game !== null && before.phase !== 'lobby' && before.phase !== 'ended';
  if (sameGame && before.phase === 'play') {
    for (const seat of seats) {
      const [was, is] = [count(before, seat), count(after, seat)];
      if (is > was) problems.push(`seat ${seat} has more pieces than before: ${is}, from ${was}`);
    }
  }
  if (before.phase === 'deploy' && (after.phase === 'play' || after.phase === 'ended')) {
    // A Player mated as their first turn starts is out before anyone has moved, pieces and all.
    const drafted = game.draft.forces
      .filter((_, seat) => !game.eliminated[seat])
      .reduce((sum, force) => sum + forceSize(force), 0);
    const onBoard = Object.keys(game.pieces).length;
    if (onBoard !== drafted)
      problems.push(
        `the board holds ${onBoard} pieces as play begins, but ${drafted} were drafted`,
      );
  }

  if (sameGame) {
    for (const seat of seats) {
      const [was, is] = [before.game!.scores[seat] ?? 0, game.scores[seat] ?? 0];
      if (is < was) problems.push(`seat ${seat}’s score went down, from ${was} to ${is}`);
    }
  }

  if (after.phase === 'play' && game.eliminated[game.turn])
    problems.push(`it is seat ${game.turn}’s turn, and they are Eliminated`);
  if (after.phase === 'play' || after.phase === 'ended') {
    for (const seat of seats) {
      if (game.eliminated[seat] && count(after, seat) > 0)
        problems.push(`seat ${seat} is Eliminated and still has pieces`);
    }
  }

  for (const [seat, id] of [...game.seats.entries(), [-1, WATCHER] as const]) {
    problems.push(...leaks(viewFor(after, id), seat));
  }
  return problems;
}

/**
 * Hidden information in a view that its viewer must not have: another Player's Force during the
 * Draft, arrangement during the Deployment, or pawn Targets before the game has ended, and the
 * legal moves of a turn that is not theirs. The viewer's seat is -1 for a device only watching.
 */
export function leaks(view: PlayerView, viewer: Seat): string[] {
  const { game } = view;
  if (!game) return [];
  const who = viewer === -1 ? 'a watching device' : `seat ${viewer}`;
  const problems: string[] = [];
  const others = game.seats.map((_, seat) => seat).filter((seat) => seat !== viewer);
  for (const seat of others) {
    if (view.phase === 'draft' && game.draft.forces[seat] !== null)
      problems.push(`${who} is shown seat ${seat}’s Force during the Draft`);
    if ((view.phase === 'draft' || view.phase === 'deploy') && game.deploy.placed[seat] !== null)
      problems.push(`${who} is shown seat ${seat}’s arrangement during the ${STEP[view.phase]}`);
  }
  if (view.phase === 'play') {
    for (const [cell, piece] of Object.entries(game.pieces)) {
      if (piece.owner === viewer) continue;
      if ('target' in piece || 'turned' in piece || 'zig' in piece)
        problems.push(`${who} is shown the Target of seat ${piece.owner}’s pawn on ${cell}`);
    }
  }
  if (game.moves.length > 0 && game.turn !== viewer)
    problems.push(`${who} is shown moves on seat ${game.turn}’s turn`);
  return problems;
}

const STEP = { draft: 'Draft', deploy: 'Deployment' };
