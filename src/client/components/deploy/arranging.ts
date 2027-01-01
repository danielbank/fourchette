import type { Arrangement, CellId, PieceType } from '../../../rules/index.ts';

/** A piece from the tray onto a cell. Whatever stood there is back in the tray. */
export const place = (cells: Arrangement, type: PieceType, cell: CellId): Arrangement => ({
  ...cells,
  [cell]: type,
});

/** A placed piece to another cell, swapping with a piece already there. */
export function shift(cells: Arrangement, from: CellId, to: CellId): Arrangement {
  const moving = cells[from];
  if (!moving || from === to) return cells;
  const next = { ...cells, [to]: moving };
  const other = cells[to];
  if (other) next[from] = other;
  else delete next[from];
  return next;
}

/** A placed piece back to the tray. */
export function lift(cells: Arrangement, cell: CellId): Arrangement {
  const next = { ...cells };
  delete next[cell];
  return next;
}
