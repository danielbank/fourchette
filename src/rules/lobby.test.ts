import { describe, expect, it } from 'vitest';
import { applyAction, newGame, viewFor, type Action, type GameState } from './index.ts';

function play(state: GameState, ...steps: [string, Action][]): GameState {
  for (const [actor, action] of steps) state = applyAction(state, actor, action).state;
  return state;
}

describe('Joining the table', () => {
  it('a Player joins with a name and a colour and appears in the list', () => {
    const g = play(newGame(), ['a', { type: 'join', name: 'Ada', colour: 'red' }]);
    expect(g.players).toEqual([{ id: 'a', name: 'Ada', colour: 'red', away: null }]);
  });

  it('the first Player to join is the host', () => {
    const g = play(
      newGame(),
      ['a', { type: 'join', name: 'Ada', colour: 'red' }],
      ['b', { type: 'join', name: 'Ben', colour: 'blue' }],
    );
    expect(g.hostId).toBe('a');
  });

  it('names are unique at the table, ignoring case and surrounding spaces', () => {
    const g = play(newGame(), ['a', { type: 'join', name: 'Ada', colour: 'red' }]);
    expect(() => applyAction(g, 'b', { type: 'join', name: '  ada ', colour: 'blue' })).toThrow(
      /name is taken/i,
    );
  });

  it('a name is trimmed, and must not be empty or too long', () => {
    const g = play(newGame(), ['a', { type: 'join', name: '  Ada  ', colour: 'red' }]);
    expect(g.players[0]?.name).toBe('Ada');
    expect(() => applyAction(g, 'b', { type: 'join', name: '   ', colour: 'blue' })).toThrow(
      /name/i,
    );
    expect(() =>
      applyAction(g, 'b', { type: 'join', name: 'x'.repeat(17), colour: 'blue' }),
    ).toThrow(/name/i);
  });

  it('colours are first come first served', () => {
    const g = play(newGame(), ['a', { type: 'join', name: 'Ada', colour: 'red' }]);
    expect(() => applyAction(g, 'b', { type: 'join', name: 'Ben', colour: 'red' })).toThrow(
      /colour is taken/i,
    );
  });

  it('only the six colours exist', () => {
    expect(() =>
      applyAction(newGame(), 'a', { type: 'join', name: 'Ada', colour: 'pink' as never }),
    ).toThrow(/colour/i);
  });

  it('a Player cannot join twice', () => {
    const g = play(newGame(), ['a', { type: 'join', name: 'Ada', colour: 'red' }]);
    expect(() => applyAction(g, 'a', { type: 'join', name: 'Ben', colour: 'blue' })).toThrow(
      /already/i,
    );
  });

  it('the table holds six Players at most', () => {
    const colours = ['red', 'blue', 'green', 'orange', 'purple', 'teal'] as const;
    let g = newGame();
    colours.forEach((colour, i) => {
      g = play(g, [`p${i}`, { type: 'join', name: `P${i}`, colour }]);
    });
    expect(() => applyAction(g, 'late', { type: 'join', name: 'Late', colour: 'red' })).toThrow(
      /full/i,
    );
  });

  it('does not change the state it was given', () => {
    const g = newGame();
    play(g, ['a', { type: 'join', name: 'Ada', colour: 'red' }]);
    expect(g.players).toEqual([]);
  });

  it('refuses an action it does not know', () => {
    expect(() => applyAction(newGame(), 'a', { type: 'nonsense' } as never)).toThrow();
  });
});

describe('The view', () => {
  it('tells each device who it is, and shows everyone the same list', () => {
    const g = play(
      newGame(),
      ['a', { type: 'join', name: 'Ada', colour: 'red' }],
      ['b', { type: 'join', name: 'Ben', colour: 'blue' }],
    );
    expect(viewFor(g, 'a').you).toBe('a');
    expect(viewFor(g, 'watcher').you).toBeNull();
    expect(viewFor(g, 'a').players).toEqual(viewFor(g, 'watcher').players);
  });
});
