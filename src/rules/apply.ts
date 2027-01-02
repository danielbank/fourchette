import { charge, mark, runDown, settle } from './clock.ts';
import { deploy, deployReady } from './deploy.ts';
import { draft, ready } from './draft.ts';
import { RuleError } from './errors.ts';
import { rejoin, remove, resign } from './leaving.ts';
import { beginPlay, move, start, toLobby } from './play.ts';
import { COLOURS, MAX_NAME_LENGTH, MAX_PLAYERS } from './types.ts';
import type { Action, ActionResult, GameState, PlayerId } from './types.ts';

/** The rules engine's action seam: the next state, leaving the one given untouched. */
export function applyAction(
  state: GameState,
  actor: PlayerId,
  action: Action,
  now = 0,
): ActionResult {
  const g = structuredClone(state);
  // Whatever came due before this action happened first.
  runDown(g, now);
  const before = mark(g);
  switch (action?.type) {
    case 'join':
      join(g, actor, action);
      break;
    case 'start':
      start(g, actor);
      break;
    case 'draft':
      draft(g, actor, action.force);
      break;
    case 'deploy':
      deploy(g, actor, action.cells);
      break;
    case 'ready':
      if (g.phase !== 'deploy') ready(g, actor, action.ready);
      // The last Ready of the Deployment begins play, and with it the first Player's turn.
      else if (deployReady(g, actor, action.ready)) beginPlay(g);
      break;
    case 'move':
      charge(g, now);
      move(g, actor, action);
      break;
    case 'resign':
      resign(g, actor);
      break;
    case 'remove':
      remove(g, actor, action.player);
      break;
    case 'rejoin':
      rejoin(g, actor, action.name);
      break;
    case 'toLobby':
      toLobby(g, actor);
      break;
    default:
      throw new RuleError('There is no such action');
  }
  settle(g, before, now);
  return { state: g };
}

/** Time passing with nobody acting: whatever has come due by now is carried out. */
export function expire(state: GameState, now: number): ActionResult {
  const g = structuredClone(state);
  runDown(g, now);
  return { state: g };
}

function join(g: GameState, actor: PlayerId, action: Extract<Action, { type: 'join' }>): void {
  if (g.phase !== 'lobby') throw new RuleError('The game has already started');
  if (g.players.some((p) => p.id === actor)) throw new RuleError('You have already joined');
  if (g.players.length >= MAX_PLAYERS) throw new RuleError('The table is full');
  const name = typeof action.name === 'string' ? action.name.trim() : '';
  if (!name) throw new RuleError('Type a name to join');
  if (name.length > MAX_NAME_LENGTH)
    throw new RuleError(`A name can be ${MAX_NAME_LENGTH} letters at most`);
  if (g.players.some((p) => p.name.toLowerCase() === name.toLowerCase()))
    throw new RuleError('That name is taken');
  if (!COLOURS.includes(action.colour)) throw new RuleError('Pick one of the six colours');
  if (g.players.some((p) => p.colour === action.colour))
    throw new RuleError('That colour is taken');
  g.players.push({ id: actor, name, colour: action.colour, away: null });
  g.hostId ??= actor;
}
