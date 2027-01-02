import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { laneOf, lanePath } from '../../../rules/index.ts';
import type {
  Board as BoardShape,
  Cell,
  CellId,
  Colour,
  Move,
  PieceView,
  Seat,
} from '../../../rules/index.ts';
import { PieceShape } from './PieceShapes.tsx';
import { Regions } from './Regions.tsx';
import { selection, type LaneChoice } from './selection.ts';
import css from './Board.module.css';

export interface SeatLook {
  name: string;
  colour: Colour;
}

interface Props {
  board: BoardShape;
  pieces: Record<CellId, PieceView>;
  /** The Player at each seat. */
  seats: SeatLook[];
  /** The seat whose Home Side is drawn nearest the viewer, and whose Lanes are shown. */
  viewFrom: Seat;
  /** The viewer's legal moves; empty when it is not their turn. */
  moves: Move[];
  lastMove: { from: CellId; to: CellId } | null;
  /** The game is over: every pawn's Lane is shown, in its Target's colour. */
  reveal?: boolean;
  /** Whether the Hill is marked. */
  hill?: boolean;
  /** Who owns each Region, in a Mode that scores them. */
  owners?: (Seat | null)[] | null;
  onMove(move: Move): void;
}

const PAD = 0.45;
/** The Facing arrow: a small wedge at the edge of the cell the pawn points at. */
const NUB = 'M-.13 -.37 L0 -.5 L.13 -.37Z';

const colourOf = (seat: SeatLook | undefined) => ({ '--pc': `var(--${seat?.colour})` }) as never;

/** Enter and Space press a drawn control, as they would a button. */
const onPress = (press: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  press();
};

const cellPoints = (board: BoardShape, c: Cell) =>
  board.cellCorners.map(([dx, dy]) => `${c.x + dx},${c.y + dy}`).join(' ');

const pathPoints = (board: BoardShape, path: CellId[]) =>
  path
    .map((id) => board.cell(id))
    .map((c) => `${c?.x},${c?.y}`)
    .join(' ');

export function Board({
  board,
  pieces,
  seats,
  viewFrom,
  moves,
  lastMove,
  reveal = false,
  hill = false,
  owners = null,
  onMove,
}: Props) {
  const [picked, setPicked] = useState<CellId | null>(null);
  const [steer, setSteer] = useState<string | null>(null);
  const [promoting, setPromoting] = useState<CellId | null>(null);
  const { selected, lanes, steering, lane, reach, movable } = selection(moves, picked, steer);
  const promotions = (promoting !== null && reach.get(promoting)) || [];

  const turn = board.seatAngle(viewFrom);

  function pick(cell: CellId | null) {
    setPicked(cell);
    setSteer(null);
    setPromoting(null);
  }
  function play(move: Move) {
    pick(null);
    onMove(move);
  }
  function tap(id: CellId) {
    const options = reach.get(id);
    if (options?.length === 1 && options[0]) play(options[0]);
    else if (options) setPromoting(id);
    else pick(movable.has(id) && id !== selected ? id : null);
  }

  return (
    <div className={css.wrap}>
      <BoardSvg board={board} viewFrom={viewFrom} hill={hill}>
        {board.cells.map((c) => (
          <CellView
            key={c.id}
            board={board}
            cell={c}
            piece={pieces[c.id]}
            seats={seats}
            turn={turn}
            selected={c.id === selected}
            last={lastMove !== null && (c.id === lastMove.from || c.id === lastMove.to)}
            target={reach.has(c.id)}
            active={movable.has(c.id) || reach.has(c.id)}
            tint={owners && c.region !== null ? seats[owners[c.region] ?? -1]?.colour : undefined}
            onTap={() => tap(c.id)}
          />
        ))}
        {owners ? <Regions board={board} owners={owners} seats={seats} /> : null}
        {reveal ? (
          <AllLanes board={board} pieces={pieces} seats={seats} />
        ) : (
          <OwnLanes board={board} pieces={pieces} viewFrom={viewFrom} selected={selected} />
        )}
        {steering && selected !== null ? (
          <LaneChoices
            board={board}
            from={selected}
            owner={viewFrom}
            lanes={lanes}
            lane={lane}
            seats={seats}
            onSteer={setSteer}
          />
        ) : null}
        {[...reach].map(([id, options]) => (
          <circle
            key={id}
            className={options[0]?.capture ? css.capture : css.step}
            cx={board.cell(id)?.x}
            cy={board.cell(id)?.y}
            r={options[0]?.capture ? 0.43 : 0.15}
          />
        ))}
      </BoardSvg>

      {steering && lane === null ? (
        <p className={css.hint} role="status">
          Tap a lane: where is this pawn headed? It cannot be changed.
        </p>
      ) : null}

      {promotions.length > 0 ? (
        <div className={css.promote} role="group" aria-label="Promote the pawn">
          <span>Promote to</span>
          {promotions.map((m) => (
            <button
              key={m.promote}
              onClick={() => play(m)}
              aria-label={m.promote}
              style={colourOf(seats[viewFrom])}
            >
              <svg viewBox="-0.5 -0.5 1 1" className={css.piece} aria-hidden="true">
                {m.promote ? <PieceShape type={m.promote} /> : null}
              </svg>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** The board's frame and cells' underlay, turned so one seat's Home Side is nearest the viewer. */
export function BoardSvg({
  board,
  viewFrom,
  hill = false,
  children,
}: {
  board: BoardShape;
  viewFrom: Seat;
  /** Whether the Hill is marked: it is there in every game, and matters in some Modes. */
  hill?: boolean;
  children: ReactNode;
}) {
  const half =
    Math.max(...board.cells.map((c) => Math.max(Math.abs(c.x), Math.abs(c.y)))) + 0.5 + PAD;
  return (
    <svg
      className={`${css.board} ${hill ? css.hilly : ''}`}
      viewBox={`${-half} ${-half} ${2 * half} ${2 * half}`}
      role="group"
      aria-label="The board, your Home Side nearest you"
    >
      <g transform={`rotate(${-board.seatAngle(viewFrom)})`}>
        {board.cells.map((c) => (
          <polygon key={c.id} className={css.under} points={cellPoints(board, c)} />
        ))}
        {children}
      </g>
    </svg>
  );
}

interface CellProps {
  board: BoardShape;
  cell: Cell;
  piece: PieceView | undefined;
  seats: SeatLook[];
  /** How far the whole board is turned for the viewer, so the piece can be stood back upright. */
  turn: number;
  selected: boolean;
  last: boolean;
  /** Whether the selected piece may move here. */
  target: boolean;
  /** Whether a tap here does anything. */
  active: boolean;
  /** The colour of the Player who owns the cell's Region, where that is shown. */
  tint?: string;
  onTap(): void;
}

export function CellView(props: CellProps) {
  const { board, cell: c, piece, seats, turn, selected, last, target, active, tint, onTap } = props;
  const points = cellPoints(board, c);
  const button = active
    ? {
        className: css.active,
        role: 'button',
        tabIndex: 0,
        'aria-label': `${piece ? `${piece.type} on ` : ''}${c.id}${target ? ', move here' : ''}`,
        'aria-pressed': target ? undefined : selected,
        onKeyDown: onPress(onTap),
      }
    : {};
  return (
    <g data-cell={c.id} onClick={onTap} {...button}>
      <polygon className={`${css.cell} ${css[`s${c.shade}`]}`} points={points} />
      {c.home !== null ? (
        <polygon
          className={`${css.home} ${c.backRow ? css.backRow : ''}`}
          style={{ fill: `var(--${seats[c.home]?.colour})` }}
          points={points}
        />
      ) : null}
      {tint ? (
        <polygon className={css.tint} style={{ fill: `var(--${tint})` }} points={points} />
      ) : null}
      {c.hill ? (
        <g className={css.hill} data-testid="hill">
          <polygon points={points} />
          <polygon
            className={css.ring}
            points={points}
            transform={`translate(${c.x} ${c.y}) scale(0.78) translate(${-c.x} ${-c.y})`}
          />
        </g>
      ) : null}
      {last ? <polygon className={css.last} points={points} /> : null}
      {selected ? <polygon className={css.selected} points={points} /> : null}
      {piece ? (
        <PieceOnCell board={board} cell={c} piece={piece} seats={seats} turn={turn} />
      ) : null}
    </g>
  );
}

function PieceOnCell({
  board,
  cell,
  piece,
  seats,
  turn,
}: Pick<CellProps, 'board' | 'cell' | 'seats' | 'turn'> & { piece: PieceView }) {
  // The arrow is drawn only on a pawn that has turned.
  const turned = piece.facing !== undefined && piece.facing !== board.seatAngle(piece.owner);
  return (
    <g
      className={css.piece}
      style={colourOf(seats[piece.owner])}
      transform={`translate(${cell.x} ${cell.y}) rotate(${turn})`}
    >
      {turned ? (
        <path
          className={css.nub}
          data-testid="facing"
          transform={`rotate(${(piece.facing ?? 0) - turn})`}
          d={NUB}
        />
      ) : null}
      <PieceShape type={piece.type} />
    </g>
  );
}

/** The viewer's own steered pawns show their Lane as a dotted line. Nobody else is sent a Target. */
function OwnLanes({
  board,
  pieces,
  viewFrom,
  selected,
}: Pick<Props, 'board' | 'pieces' | 'viewFrom'> & { selected: CellId | null }) {
  return Object.entries(pieces).map(([cell, piece]) => {
    const own = piece.owner === viewFrom ? laneOf(piece) : undefined;
    if (!own) return null;
    const path = lanePath(board, cell, own);
    const end = board.cell(path.at(-1) ?? cell);
    return (
      <g
        key={cell}
        className={`${css.lane} ${cell === selected ? css.laneOn : ''}`}
        data-testid="lane"
      >
        <polyline points={pathPoints(board, path)} />
        <circle cx={end?.x} cy={end?.y} r={0.13} />
      </g>
    );
  });
}

/** Once the game is over every pawn's Target is revealed: each Lane in its Target's colour. */
function AllLanes({ board, pieces, seats }: Pick<Props, 'board' | 'pieces' | 'seats'>) {
  return Object.entries(pieces).map(([cell, piece]) => {
    const lane = laneOf(piece);
    if (!lane) return null;
    const path = lanePath(board, cell, lane);
    const end = board.cell(path.at(-1) ?? cell);
    return (
      <g
        key={cell}
        className={css.revealed}
        style={colourOf(seats[lane.target])}
        data-testid="revealed-lane"
        data-target={lane.target}
      >
        <polyline points={pathPoints(board, path)} />
        <circle cx={end?.x} cy={end?.y} r={0.14} />
        <circle className={css.pip} cx={board.cell(cell)?.x} cy={board.cell(cell)?.y} r={0.13} />
      </g>
    );
  });
}

interface ChoicesProps {
  board: BoardShape;
  from: CellId;
  owner: Seat;
  lanes: LaneChoice[];
  lane: LaneChoice | null;
  seats: SeatLook[];
  onSteer(key: string): void;
}

/** An alternating Lane comes in two forms, told apart by the step taken first. */
const FIRST_STEP = [', stepping left first', ', stepping right first'];

/** The Lane picker: each Lane open to the pawn, drawn in its Target's colour, to be tapped. */
function LaneChoices({ board, from, owner, lanes, lane, seats, onSteer }: ChoicesProps) {
  return lanes.map(({ key, target, zig }) => {
    const path = lanePath(board, from, { owner, target, zig });
    const end = board.cell(path.at(-1) ?? from);
    return (
      <g
        key={key}
        className={[
          css.choice,
          lane?.key === key ? css.choiceOn : '',
          lane === null ? '' : css.picked,
        ].join(' ')}
        style={colourOf(seats[target])}
        role="button"
        tabIndex={0}
        aria-label={`Steer this pawn at ${seats[target]?.name}${zig === undefined ? '' : FIRST_STEP[zig]}`}
        aria-pressed={lane?.key === key}
        data-testid="lane-choice"
        data-target={target}
        data-lane={key}
        onClick={() => onSteer(key)}
        onKeyDown={onPress(() => onSteer(key))}
      >
        <polyline className={css.choiceHit} points={pathPoints(board, path)} />
        <polyline className={css.choiceLine} points={pathPoints(board, path)} />
        <circle className={css.choiceEnd} cx={end?.x} cy={end?.y} r={0.34} />
      </g>
    );
  });
}
