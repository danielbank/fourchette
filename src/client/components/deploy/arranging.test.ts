import { describe, expect, it } from 'vitest';
import { lift, place, shift } from './arranging.ts';

describe('Arranging a Deployment', () => {
  it('a piece from the tray goes onto a cell, sending back whatever stood there', () => {
    expect(place({}, 'king', 'a')).toEqual({ a: 'king' });
    expect(place({ a: 'pawn', b: 'rook' }, 'king', 'a')).toEqual({ a: 'king', b: 'rook' });
  });

  it('a placed piece moves to a free cell', () => {
    expect(shift({ a: 'king' }, 'a', 'b')).toEqual({ b: 'king' });
  });

  it('a placed piece swaps with the piece on the cell it is moved to', () => {
    expect(shift({ a: 'king', b: 'pawn' }, 'a', 'b')).toEqual({ a: 'pawn', b: 'king' });
  });

  it('moving a piece onto its own cell, or from an empty one, changes nothing', () => {
    const cells = { a: 'king' } as const;
    expect(shift(cells, 'a', 'a')).toBe(cells);
    expect(shift(cells, 'z', 'a')).toBe(cells);
  });

  it('a placed piece goes back to the tray', () => {
    expect(lift({ a: 'king', b: 'pawn' }, 'a')).toEqual({ b: 'pawn' });
  });
});
