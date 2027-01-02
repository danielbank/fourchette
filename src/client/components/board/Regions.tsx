import type { Board, Seat } from '../../../rules/index.ts';
import { regionEdges } from './regionEdges.ts';
import css from './Board.module.css';

interface Props {
  board: Board;
  /** Who owns each Region: a seat, or null for nobody. */
  owners: (Seat | null)[];
  seats: { colour: string }[];
}

/** The boundary of every Region, drawn in its owner's colour, or dashed where nobody owns it. */
export function Regions({ board, owners, seats }: Props) {
  return (
    <g className={css.regions} data-testid="regions">
      {regionEdges(board).map((e) => {
        const owner = owners[e.region] ?? null;
        return (
          <line
            key={`${e.x1},${e.y1},${e.x2},${e.y2}`}
            className={owner === null ? css.unowned : css.owned}
            style={owner === null ? undefined : { stroke: `var(--${seats[owner]?.colour})` }}
            x1={e.x1}
            y1={e.y1}
            x2={e.x2}
            y2={e.y2}
          />
        );
      })}
    </g>
  );
}
