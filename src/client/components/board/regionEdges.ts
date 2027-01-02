import type { Board } from '../../../rules/index.ts';

export interface RegionEdge {
  region: number;
  /** The edge's two ends, moved a little way into its own Region so neighbours do not overlap. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** How far inside its Region a boundary is drawn, in cell widths. */
const INSET = 0.07;

type Shape = Pick<Board, 'cells' | 'cellCorners'>;

/** Every cell edge that has a Region on one side and not the same Region on the other. */
export function regionEdges(board: Shape): RegionEdge[] {
  const key = (x: number, y: number) => `${Math.round(x * 100)},${Math.round(y * 100)}`;
  const corners = board.cellCorners;
  const sides = board.cells.flatMap((cell) =>
    corners.map((a, i) => {
      const b = corners[(i + 1) % corners.length]!;
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const;
      return { cell, a, b, mid, at: key(cell.x + mid[0], cell.y + mid[1]) };
    }),
  );
  // The Regions that meet at each edge: one for an edge inside a Region counted twice.
  const meeting = new Map<string, (number | null)[]>();
  for (const side of sides)
    meeting.set(side.at, [...(meeting.get(side.at) ?? []), side.cell.region]);

  return sides.flatMap(({ cell, a, b, mid, at }) => {
    const region = cell.region;
    if (region === null || meeting.get(at)?.filter((r) => r === region).length === 2) return [];
    // Toward the cell's centre, which is at the origin of its corners.
    const reach = Math.hypot(mid[0], mid[1]);
    const [dx, dy] = [(-mid[0] / reach) * INSET, (-mid[1] / reach) * INSET];
    return [
      {
        region,
        x1: cell.x + a[0] + dx,
        y1: cell.y + a[1] + dy,
        x2: cell.x + b[0] + dx,
        y2: cell.y + b[1] + dy,
      },
    ];
  });
}
