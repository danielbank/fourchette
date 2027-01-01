import { useState } from 'react';
import type {
  Board as BoardShape,
  Cell,
  CellId,
  Colour,
  Move,
  Piece,
} from '../../../rules/index.ts';
import { PieceShape } from './PieceShapes.tsx';
import css from './Board.module.css';

interface Props {
  board: BoardShape;
  pieces: Record<CellId, Piece>;
  /** The colour of the Player at each seat. */
  colours: Colour[];
  /** The seat whose Home Side is drawn nearest the viewer. */
  viewFrom: number;
  /** The viewer's legal moves; empty when it is not their turn. */
  moves: Move[];
  lastMove: { from: CellId; to: CellId } | null;
  onMove(move: Move): void;
}

const PAD = 0.45;

export function Board({ board, pieces, colours, viewFrom, moves, lastMove, onMove }: Props) {
  const [picked, setPicked] = useState<CellId | null>(null);
  // A selection only lasts while that piece can still move.
  const selected = picked !== null && moves.some((m) => m.from === picked) ? picked : null;
  const reach = new Map(moves.filter((m) => m.from === selected).map((m) => [m.to, m]));
  const movable = new Set(moves.map((m) => m.from));

  const turn = board.seatAngle(viewFrom);
  const half =
    Math.max(...board.cells.map((c) => Math.max(Math.abs(c.x), Math.abs(c.y)))) + 0.5 + PAD;
  const points = (c: Cell) =>
    board.cellCorners.map(([dx, dy]) => `${c.x + dx},${c.y + dy}`).join(' ');

  function tap(id: CellId) {
    const move = reach.get(id);
    if (move) {
      setPicked(null);
      onMove(move);
    } else {
      setPicked(movable.has(id) && id !== selected ? id : null);
    }
  }

  return (
    <svg
      className={css.board}
      viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`}
      role="group"
      aria-label="The board, your Home Side nearest you"
    >
      <g transform={`rotate(${-turn})`}>
        {board.cells.map((c) => (
          <polygon key={c.id} className={css.under} points={points(c)} />
        ))}
        {board.cells.map((c) => {
          const piece = pieces[c.id];
          const move = reach.get(c.id);
          const active = movable.has(c.id) || move !== undefined;
          const label = `${piece ? `${piece.type} on ` : ''}${c.id}${move ? ', move here' : ''}`;
          return (
            <g
              key={c.id}
              data-cell={c.id}
              className={active ? css.active : undefined}
              role={active ? 'button' : undefined}
              tabIndex={active ? 0 : undefined}
              aria-label={active ? label : undefined}
              aria-pressed={active && !move ? c.id === selected : undefined}
              onClick={() => tap(c.id)}
              onKeyDown={(e) => {
                if (active && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  tap(c.id);
                }
              }}
            >
              <polygon className={`${css.cell} ${css[`s${c.shade}`]}`} points={points(c)} />
              {c.home !== null ? (
                <polygon
                  className={`${css.home} ${c.backRow ? css.backRow : ''}`}
                  style={{ fill: `var(--${colours[c.home]})` }}
                  points={points(c)}
                />
              ) : null}
              {lastMove && (c.id === lastMove.from || c.id === lastMove.to) ? (
                <polygon className={css.last} points={points(c)} />
              ) : null}
              {c.id === selected ? <polygon className={css.selected} points={points(c)} /> : null}
              {piece ? (
                <g
                  className={css.piece}
                  style={{ '--pc': `var(--${colours[piece.owner]})` } as never}
                  transform={`translate(${c.x} ${c.y}) rotate(${turn})`}
                >
                  <PieceShape type={piece.type} />
                </g>
              ) : null}
              {move ? (
                <circle
                  className={move.capture ? css.capture : css.step}
                  cx={c.x}
                  cy={c.y}
                  r={move.capture ? 0.43 : 0.15}
                />
              ) : null}
            </g>
          );
        })}
      </g>
    </svg>
  );
}
