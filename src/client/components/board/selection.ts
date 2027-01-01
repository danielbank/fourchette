import type { CellId, Move, Seat } from '../../../rules/index.ts';

/** A Lane open to an unsteered pawn: its Target and, where the Lane alternates, its first step. */
export interface LaneChoice {
  key: string;
  target: Seat;
  zig?: 0 | 1;
}

export interface Selection {
  /** The cell of the piece being moved, if one is picked and can still move. */
  selected: CellId | null;
  /** The Lanes open to a selected pawn that has not been steered yet. */
  lanes: LaneChoice[];
  /** Whether a Lane has to be picked before a cell. */
  steering: boolean;
  /** The Lane picked, while steering. */
  lane: LaneChoice | null;
  /** The cells the selected piece may go to, with the moves that go there. */
  reach: Map<CellId, Move[]>;
  /** The cells holding a piece that has a legal move. */
  movable: Set<CellId>;
}

const keyOf = (m: Move) => `${m.target}${m.zig === undefined ? '' : `:${m.zig}`}`;

/** What a tap on a piece, and then on a Lane, has selected so far. `steer` is a Lane's key. */
export function selection(moves: Move[], picked: CellId | null, steer: string | null): Selection {
  // A selection only lasts while that piece can still move.
  const selected = picked !== null && moves.some((m) => m.from === picked) ? picked : null;
  const mine = moves.filter((m) => m.from === selected);
  const open = new Map<string, LaneChoice>();
  for (const m of mine) {
    if (m.target === undefined) continue;
    const choice: LaneChoice = { key: keyOf(m), target: m.target };
    if (m.zig !== undefined) choice.zig = m.zig;
    open.set(choice.key, choice);
  }
  const lanes = [...open.values()];
  // An unsteered pawn with more than one Lane open: the Lane is picked before the cell.
  const steering = lanes.length > 1;
  const lane = (steering && steer !== null && open.get(steer)) || null;
  const reach = new Map<CellId, Move[]>();
  for (const m of steering ? mine.filter((x) => keyOf(x) === lane?.key) : mine) {
    reach.set(m.to, [...(reach.get(m.to) ?? []), m]);
  }
  return { selected, lanes, steering, lane, reach, movable: new Set(moves.map((m) => m.from)) };
}
