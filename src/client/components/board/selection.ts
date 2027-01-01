import type { CellId, Move, Seat } from '../../../rules/index.ts';

export interface Selection {
  /** The cell of the piece being moved, if one is picked and can still move. */
  selected: CellId | null;
  /** The Targets open to a selected pawn that has not been steered yet. */
  targets: Seat[];
  /** Whether a Lane has to be picked before a cell. */
  steering: boolean;
  /** The Lane picked, while steering. */
  lane: Seat | null;
  /** The cells the selected piece may go to, with the moves that go there. */
  reach: Map<CellId, Move[]>;
  /** The cells holding a piece that has a legal move. */
  movable: Set<CellId>;
}

/** What a tap on a piece, and then on a Lane, has selected so far. */
export function selection(moves: Move[], picked: CellId | null, steer: Seat | null): Selection {
  // A selection only lasts while that piece can still move.
  const selected = picked !== null && moves.some((m) => m.from === picked) ? picked : null;
  const mine = moves.filter((m) => m.from === selected);
  const targets = [...new Set(mine.flatMap((m) => (m.target === undefined ? [] : [m.target])))];
  // An unsteered pawn with more than one Lane open: the Lane is picked before the cell.
  const steering = targets.length > 1;
  const lane = steering && steer !== null && targets.includes(steer) ? steer : null;
  const reach = new Map<CellId, Move[]>();
  for (const m of steering ? mine.filter((x) => x.target === lane) : mine) {
    reach.set(m.to, [...(reach.get(m.to) ?? []), m]);
  }
  return { selected, targets, steering, lane, reach, movable: new Set(moves.map((m) => m.from)) };
}
