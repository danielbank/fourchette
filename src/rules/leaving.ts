/** Leaving a game and coming back: resigning, removal by the host, devices going and returning. */
import { mark, runDown, settle } from './clock.ts';
import { RuleError } from './errors.ts';
import { leave } from './play.ts';
import type { ActionResult, Game, GameState, PlayerId } from './types.ts';

function playing(g: GameState): Game {
  if (!g.game || g.phase === 'ended') throw new RuleError('There is no game being played');
  return g.game;
}

/** A Player gives up: Eliminated, their pieces removed, their score kept. */
export function resign(g: GameState, actor: PlayerId): void {
  const game = playing(g);
  const seat = game.seats.indexOf(actor);
  if (seat === -1) throw new RuleError('You are not in this game');
  if (game.eliminated[seat]) throw new RuleError('You are already out');
  leave(g, seat);
}

/** The host removes a Player, with the same effect as that Player resigning. */
export function remove(g: GameState, actor: PlayerId, player: PlayerId): void {
  const game = playing(g);
  if (actor !== g.hostId) throw new RuleError('Only the host can remove a Player');
  const seat = game.seats.indexOf(player);
  if (seat === -1) throw new RuleError('That Player is not in this game');
  if (game.eliminated[seat]) throw new RuleError('That Player is already out');
  leave(g, seat);
}

/**
 * A device that is not playing takes the place of a Player whose own device is away, by their
 * name. It is that Player from then on; the device they left is only watching.
 */
export function rejoin(g: GameState, actor: PlayerId, name: unknown): void {
  if (g.players.some((p) => p.id === actor)) throw new RuleError('You are already playing');
  const asked = typeof name === 'string' ? name.trim().toLowerCase() : '';
  const player = g.players.find((p) => p.name.toLowerCase() === asked);
  if (!player) throw new RuleError('No Player has that name');
  if (player.away === null) throw new RuleError(`${player.name} is still here`);
  const left = player.id;
  player.id = actor;
  player.away = null;
  if (g.hostId === left) g.hostId = actor;
  if (g.game) g.game.seats = g.game.seats.map((id) => (id === left ? actor : id));
}

/**
 * The server saying a Player's device has gone, or is back. Not a Player's action: no device
 * can say it of itself or of another.
 */
export function presence(
  state: GameState,
  player: PlayerId,
  here: boolean,
  now: number,
): ActionResult {
  const g = structuredClone(state);
  runDown(g, now);
  const found = g.players.find((p) => p.id === player);
  if (!found) return { state: g };
  const before = mark(g);
  found.away = here ? null : (found.away ?? now);
  settle(g, before, now);
  return { state: g };
}
