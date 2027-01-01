import { describe, expect, it } from 'vitest';
import type { Move } from '../../../rules/index.ts';
import { selection } from './selection.ts';

const step = (to: string, extra: Partial<Move> = {}): Move => ({
  from: 'a',
  to,
  capture: false,
  ...extra,
});

describe('Selecting a move on the board', () => {
  it('a piece with one way to each cell goes straight to picking the cell', () => {
    const s = selection([step('b'), step('c')], 'a', null);
    expect(s).toMatchObject({ selected: 'a', steering: false, lane: null });
    expect([...s.reach.keys()]).toEqual(['b', 'c']);
  });

  it('a selection is dropped when that piece has no move', () => {
    expect(selection([step('b')], 'z', null).selected).toBeNull();
    expect(selection([], 'a', null).reach.size).toBe(0);
  });

  it('an unsteered pawn with several Lanes shows no cells until a Lane is picked', () => {
    const moves = [1, 2, 3].flatMap((target) => [step('b', { target }), step('c', { target })]);
    const before = selection(moves, 'a', null);
    expect(before).toMatchObject({ steering: true, targets: [1, 2, 3], lane: null });
    expect(before.reach.size).toBe(0);
    const after = selection(moves, 'a', 3);
    expect(after.lane).toBe(3);
    expect(after.reach.get('b')).toEqual([step('b', { target: 3 })]);
  });

  it('a pawn with a single Lane needs no picking', () => {
    const s = selection([step('b', { target: 1 }), step('c', { target: 1 })], 'a', null);
    expect(s.steering).toBe(false);
    expect(s.reach.size).toBe(2);
  });

  it('a Lane picked for another pawn does not carry over', () => {
    const moves = [1, 2].map((target) => step('b', { target }));
    expect(selection(moves, 'a', 3).lane).toBeNull();
  });

  it('a promotion offers several moves to one cell', () => {
    const moves = (['queen', 'rook', 'bishop', 'knight'] as const).map((promote) =>
      step('b', { promote }),
    );
    expect(selection(moves, 'a', null).reach.get('b')).toHaveLength(4);
  });
});
