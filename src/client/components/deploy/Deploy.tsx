import { useRef, useState, type PointerEvent } from 'react';
import {
  createBoard,
  PIECE_TYPES,
  unplaced,
  type Arrangement,
  type Board,
  type CellId,
  type Force,
  type GameView,
  type PieceType,
  type Player,
  type PlayerView,
  type Seat,
  MODES,
  type Mode,
} from '../../../rules/index.ts';
import { send } from '../../socket.ts';
import { BoardSvg, CellView } from '../board/Board.tsx';
import { Regions } from '../board/Regions.tsx';
import { PieceShape } from '../board/PieceShapes.tsx';
import { setupLabel } from '../clockText.ts';
import { Countdown } from '../Countdown.tsx';
import { Leaving } from '../Leaving.tsx';
import { seated } from '../seated.ts';
import { lift, place, shift } from './arranging.ts';
import css from './Deploy.module.css';

const NOTHING: Arrangement = {};

/** The Deployment: the viewer's Force to arrange on their home, and who is Ready. */
export function Deploy({ view, game }: { view: PlayerView; game: GameView }) {
  const players = seated(view, game);
  const board = createBoard(players.length);
  const seat = game.yourSeat;
  const force = seat === null ? null : game.draft.forces[seat];
  const mode = MODES[view.settings.mode];

  return (
    <div className={css.deploy}>
      {seat !== null && force ? (
        <Table
          view={view}
          board={board}
          players={players}
          mode={mode}
          owners={game.owners}
          seat={seat}
          force={force}
          placed={game.deploy.placed[seat] ?? NOTHING}
          locked={game.deploy.ready[seat] === true}
        />
      ) : (
        <>
          <aside className={css.rail}>
            <Heading view={view} players={players.length} mode={mode.name} />
            <p className={css.note}>The Players are deploying their Forces.</p>
          </aside>
          <div className={css.play}>
            <div className={css.boardwrap}>
              <BoardSvg board={board} viewFrom={0} hill={mode.hill}>
                <Cells board={board} players={players} owners={game.owners} />
              </BoardSvg>
            </div>
          </div>
        </>
      )}
      <Seats view={view} players={players} game={game} />
    </div>
  );
}

function Heading({ view, players, mode }: { view: PlayerView; players: number; mode: string }) {
  return (
    <div>
      <h1>Deployment</h1>
      <div className={css.meta}>
        {mode} · {players} players
      </div>
      <div className={css.meta}>
        <Countdown view={view} label={view.game ? setupLabel(view.game) : undefined} />
      </div>
    </div>
  );
}

/** What the Player is holding, about to be put down: a kind from the tray or a placed piece. */
type Held = { from: 'tray'; type: PieceType } | { from: 'cell'; cell: CellId } | null;

interface TableProps {
  board: Board;
  players: Player[];
  seat: Seat;
  force: Force;
  /** The arrangement the server has. */
  placed: Arrangement;
  /** Ready: nothing can be rearranged until the Player un-Readies. */
  locked: boolean;
  mode: Mode;
  view: PlayerView;
  /** Who owns each Region as the game starts, in a Mode that scores them. */
  owners: (Seat | null)[] | null;
}

/** A piece being dragged: where it came from, and where the pointer is once it has moved. */
interface Drag {
  cell: CellId;
  x: number;
  y: number;
  moved: boolean;
}

function Table({ view, board, players, mode, seat, force, placed, locked, owners }: TableProps) {
  // Taps land faster than the server answers, so the arrangement on its way there is shown meanwhile.
  const [sending, setSending] = useState<Arrangement | null>(null);
  const sends = useRef(0);
  const cells = sending ?? placed;
  const [held, setHeld] = useState<Held>(null);
  const drag = useRef<Drag | null>(null);
  const dropped = useRef(false);
  const [ghost, setGhost] = useState<{ type: PieceType; x: number; y: number } | null>(null);

  const tray = unplaced(force, cells);
  const left = PIECE_TYPES.reduce((sum, type) => sum + tray[type], 0);
  const colour = { '--pc': `var(--${players[seat]?.colour})` } as never;
  const mine = (cell: CellId) => board.cell(cell)?.home === seat;

  function arrange(next: Arrangement) {
    if (next === cells) return;
    const id = ++sends.current;
    setSending(next);
    void send({ type: 'deploy', cells: next }).then(() => {
      if (sends.current === id) setSending(null);
    });
  }

  function tap(cell: CellId) {
    // The click that ends a drag is not a tap.
    if (locked || dropped.current || !mine(cell)) return;
    if (held?.from === 'tray') {
      arrange(place(cells, held.type, cell));
      // Keep hold of the kind while the tray has more of it: pawns go down one tap each.
      const more = tray[held.type] - 1 + (cells[cell] === held.type ? 1 : 0);
      if (more <= 0) setHeld(null);
    } else if (held?.from === 'cell') {
      arrange(shift(cells, held.cell, cell));
      setHeld(null);
    } else if (cells[cell]) {
      setHeld({ from: 'cell', cell });
    }
  }

  function toTray(cell: CellId) {
    arrange(lift(cells, cell));
    setHeld(null);
  }

  function pointerDown(e: PointerEvent) {
    const cell = (e.target as Element).closest<SVGElement>('[data-cell]')?.dataset.cell;
    if (locked || !cell || !cells[cell]) return;
    drag.current = { cell, x: e.clientX, y: e.clientY, moved: false };
  }
  function pointerMove(e: PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return;
    d.moved = true;
    const type = cells[d.cell];
    if (type) setGhost({ type, x: e.clientX, y: e.clientY });
  }
  function pointerUp(e: PointerEvent) {
    const d = drag.current;
    drag.current = null;
    setGhost(null);
    if (!d?.moved) return;
    dropped.current = true;
    window.setTimeout(() => (dropped.current = false), 0);
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const to = under?.closest<SVGElement>('[data-cell]')?.dataset.cell;
    if (to && mine(to)) arrange(shift(cells, d.cell, to));
    else if (under?.closest('[data-tray]')) arrange(lift(cells, d.cell));
    setHeld(null);
  }

  return (
    <div
      className={css.table}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={() => {
        drag.current = null;
        setGhost(null);
      }}
    >
      <aside className={css.rail} data-tray style={colour}>
        <Heading view={view} players={players.length} mode={mode.name} />
        <section className={css.tray} aria-labelledby="deploy-tray">
          <h2 id="deploy-tray" className={css.sub}>
            Your tray
          </h2>
          {left === 0 ? (
            <p className={css.empty}>Every piece is placed.</p>
          ) : (
            <ul className={css.kinds}>
              {PIECE_TYPES.filter((type) => tray[type] > 0).map((type) => {
                const on = held?.from === 'tray' && held.type === type;
                return (
                  <li key={type}>
                    <button
                      className={css.kind}
                      aria-pressed={on}
                      aria-label={`${type}, ${tray[type]} to place`}
                      data-testid={`tray-${type}`}
                      disabled={locked}
                      onClick={() => setHeld(on ? null : { from: 'tray', type })}
                    >
                      <svg viewBox="-0.5 -0.5 1 1" className={css.piece} aria-hidden="true">
                        <PieceShape type={type} />
                      </svg>
                      <span className={css.count}>×{tray[type]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {locked ? (
            <button
              className={css.secondary}
              onClick={() => void send({ type: 'ready', ready: false })}
            >
              Change my Deployment
            </button>
          ) : (
            <button
              className={css.primary}
              onClick={() => void send({ type: 'ready', ready: true })}
              disabled={left > 0}
            >
              Ready
            </button>
          )}
          {held?.from === 'cell' ? (
            <button className={css.secondary} onClick={() => toTray(held.cell)}>
              Back to the tray
            </button>
          ) : null}
          <p className={css.note} role="status">
            {hint(locked, left, held)}
          </p>
        </section>
      </aside>
      <div className={css.play}>
        <div className={css.boardwrap} style={colour}>
          <BoardSvg board={board} viewFrom={seat} hill={mode.hill}>
            <Cells
              board={board}
              players={players}
              seat={seat}
              cells={cells}
              held={held}
              open={!locked}
              owners={owners}
              onTap={tap}
            />
          </BoardSvg>
        </div>
      </div>
      {ghost ? (
        <svg
          viewBox="-0.5 -0.5 1 1"
          className={`${css.piece} ${css.ghost}`}
          style={{ left: ghost.x, top: ghost.y, ...(colour as object) }}
          aria-hidden="true"
        >
          <PieceShape type={ghost.type} />
        </svg>
      ) : null}
    </div>
  );
}

function hint(locked: boolean, left: number, held: Held): string {
  if (locked) return 'Your Deployment is locked. You can change it until the last Player is Ready.';
  if (held?.from === 'tray') return `Tap a cell of your home to place the ${held.type}.`;
  if (held?.from === 'cell') return 'Tap another cell of your home to move or swap it.';
  if (left > 0) return 'Pick a piece, then tap a cell of your home. Any piece may go on any cell.';
  return 'Tap or drag a piece to rearrange. Nobody sees your Deployment until everyone is Ready.';
}

interface CellsProps {
  board: Board;
  players: Player[];
  /** The deploying Player's seat, arrangement and hand; absent for a device only watching. */
  seat?: Seat;
  cells?: Arrangement;
  held?: Held;
  /** Whether the arrangement can be changed. */
  open?: boolean;
  owners?: (Seat | null)[] | null;
  onTap?(cell: CellId): void;
}

function Cells({
  board,
  players,
  seat,
  cells = NOTHING,
  held = null,
  open = false,
  owners = null,
  onTap,
}: CellsProps) {
  const turn = seat === undefined ? 0 : board.seatAngle(seat);
  const holding = held !== null;
  return (
    <>
      {board.cells.map((c) => {
        const type = cells[c.id];
        const home = open && c.home === seat;
        return (
          <CellView
            key={c.id}
            board={board}
            cell={c}
            piece={type && seat !== undefined ? { type, owner: seat } : undefined}
            seats={players}
            turn={turn}
            selected={held?.from === 'cell' && held.cell === c.id}
            last={false}
            target={home && holding}
            active={home && (holding || type !== undefined)}
            onTap={() => onTap?.(c.id)}
          />
        );
      })}
      {owners ? <Regions board={board} owners={owners} seats={players} /> : null}
      {open && holding
        ? board.cells
            .filter((c) => c.home === seat && !cells[c.id])
            .map((c) => <circle key={c.id} className={css.spot} cx={c.x} cy={c.y} r={0.15} />)
        : null}
    </>
  );
}

function Seats({ view, players, game }: { view: PlayerView; players: Player[]; game: GameView }) {
  const waitingOn = game.deploy.ready.filter((r) => !r).length;
  return (
    <section className={css.seats} aria-labelledby="deploy-seats">
      <h2 id="deploy-seats" className={css.sub}>
        Forces
      </h2>
      <ol>
        {players.map((p, s) => (
          <li key={p.id} data-testid="seat" style={{ '--pc': `var(--${p.colour})` } as never}>
            <span className={css.who}>
              <span className={css.swatch} />
              <span className={css.name}>{p.name}</span>
              {s === game.yourSeat ? <span className={css.tag}>you</span> : null}
              {p.away === null ? null : <span className={css.tag}>away</span>}
              {s === game.first ? <span className={css.tag}>moves first</span> : null}
              <span className={game.deploy.ready[s] ? css.ready : css.busy}>
                {game.deploy.ready[s] ? 'Ready' : 'Deploying'}
              </span>
            </span>
            <ForceLine force={game.draft.forces[s] ?? null} />
          </li>
        ))}
      </ol>
      <p className={css.note}>
        {waitingOn === 1 ? 'Waiting on one Player.' : `Waiting on ${waitingOn} Players.`}{' '}
        Deployments are revealed together when everyone is Ready.
      </p>
      <Leaving view={view} game={game} />
    </section>
  );
}

/** A revealed Force: each kind bought, with how many. */
function ForceLine({ force }: { force: Force | null }) {
  if (!force) return null;
  return (
    <span className={css.force}>
      {PIECE_TYPES.filter((type) => force[type] > 0).map((type) => (
        <span key={type} className={css.bought} aria-label={`${force[type]} ${type}`}>
          <svg viewBox="-0.5 -0.5 1 1" className={css.piece} aria-hidden="true">
            <PieceShape type={type} />
          </svg>
          {force[type]}
        </span>
      ))}
    </span>
  );
}
