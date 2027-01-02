import { describe, expect, it } from 'vitest';
import { createBoard } from '../../../rules/index.ts';
import { regionEdges } from './regionEdges.ts';

describe('The boundaries of the Regions', () => {
  it('run all the way round each 4×4 quadrant at two Players', () => {
    const edges = regionEdges(createBoard(2));
    for (let region = 0; region < 4; region++) {
      expect(edges.filter((e) => e.region === region)).toHaveLength(16);
    }
  });

  it('are drawn inside their own Region, so two neighbours never share a line', () => {
    const edges = regionEdges(createBoard(2));
    // Regions 0 and 1 meet along x = 0: one keeps to the left of it, the other to the right.
    const upright = edges.filter(
      (e) => Math.abs(e.x1 - e.x2) < 1e-9 && Math.abs(e.x1) < 0.5 && e.y1 + e.y2 > 0,
    );
    expect(upright.filter((e) => e.region === 0).every((e) => e.x1 < 0)).toBe(true);
    expect(upright.filter((e) => e.region === 1).every((e) => e.x1 > 0)).toBe(true);
    expect(upright).toHaveLength(8);
  });

  it('leave the hexagon centre outside every wedge', () => {
    const board = createBoard(6);
    const edges = regionEdges(board);
    // Each of the centre's six sides is a boundary of the wedge beyond it.
    const near = edges.filter((e) => Math.hypot((e.x1 + e.x2) / 2, (e.y1 + e.y2) / 2) < 0.7);
    expect(near).toHaveLength(6);
    expect(new Set(near.map((e) => e.region)).size).toBe(6);
  });
});
