import { useRef, useState } from 'react';
import {
  createBoard,
  forceCap,
  forceCost,
  forceSize,
  kingMaximum,
  MODES,
  PIECE_TYPES,
  type Force,
  type GameView,
  type PieceType,
  type PlayerView,
} from '../../rules/index.ts';
import { send } from '../socket.ts';
import { Board } from './board/Board.tsx';
import { setupLabel } from './clockText.ts';
import { Countdown } from './Countdown.tsx';
import { Leaving } from './Leaving.tsx';
import { PieceShape } from './board/PieceShapes.tsx';
import { modeName } from './modeText.ts';
import { seated } from './seated.ts';
import css from './Draft.module.css';

const NO_MOVES: never[] = [];
const NO_PIECES = {};

/** The Draft: the viewer's own Force to edit, who is Ready, and the board with its seats. */
export function Draft({ view, game }: { view: PlayerView; game: GameView }) {
  const players = seated(view, game);
  const board = createBoard(players.length);
  const seat = game.yourSeat;
  const force = seat === null ? null : (game.draft.forces[seat] ?? null);
  const waitingOn = game.draft.ready.filter((r) => !r).length;

  return (
    <div className={css.draft}>
      <aside className={css.rail}>
        <div>
          <h1>Draft</h1>
          <div className={css.meta}>
            {modeName(view.settings)} · {players.length} players
          </div>
          <div className={css.meta}>
            <Countdown view={view} label={setupLabel(game)} />
          </div>
        </div>
        {seat !== null && force ? (
          <Shop
            force={force}
            budget={game.draft.budget}
            cap={forceCap(board, seat)}
            costs={board.costs}
            colour={players[seat]?.colour ?? 'red'}
            locked={game.draft.ready[seat] === true}
            blocked={view.draftBlocked}
            kings={kingMaximum(view.settings)}
          />
        ) : (
          <p className={css.note}>The Players are drafting their Forces.</p>
        )}
        <section aria-labelledby="draft-seats">
          <h2 id="draft-seats" className={css.sub}>
            Seats
          </h2>
          <ol className={css.seats}>
            {players.map((p, s) => (
              <li key={p.id} data-testid="seat">
                <span className={css.swatch} style={{ background: `var(--${p.colour})` }} />
                <span className={css.name}>{p.name}</span>
                {s === seat ? <span className={css.tag}>you</span> : null}
                {p.away === null ? null : <span className={css.tag}>away</span>}
                {s === game.first ? <span className={css.tag}>moves first</span> : null}
                <span className={game.draft.ready[s] ? css.ready : css.busy}>
                  {game.draft.ready[s] ? 'Ready' : 'Drafting'}
                </span>
              </li>
            ))}
          </ol>
          <p className={css.note} role="status">
            {waitingOn === 1 ? 'Waiting on one Player.' : `Waiting on ${waitingOn} Players.`} Forces
            are revealed together when everyone is Ready.
          </p>
        </section>
        <Leaving view={view} game={game} />
      </aside>
      <div className={css.play}>
        <div className={css.boardwrap}>
          <Board
            board={board}
            pieces={NO_PIECES}
            seats={players}
            viewFrom={seat ?? 0}
            moves={NO_MOVES}
            lastMove={null}
            hill={MODES[view.settings.mode].hill}
            owners={game.owners}
            onMove={() => undefined}
          />
        </div>
      </div>
    </div>
  );
}

interface ShopProps {
  force: Force;
  budget: number;
  /** The most pieces the Force may hold. */
  cap: number;
  costs: Readonly<Record<PieceType, number>>;
  colour: string;
  /** Ready: the Force cannot be edited until the Player un-Readies. */
  locked: boolean;
  /** Why the Force cannot be locked yet, as the server has it. */
  blocked: string | null;
  /** The most kings the Force may hold, or null for no limit. */
  kings: number | null;
}

function Shop({ force: drafted, budget, cap, costs, colour, locked, blocked, kings }: ShopProps) {
  // Taps land faster than the server answers, so the Force on its way there is shown meanwhile.
  const [sending, setSending] = useState<Force | null>(null);
  const sends = useRef(0);
  const force = sending ?? drafted;
  const left = budget - forceCost({ costs }, force);
  const size = forceSize(force);
  function set(type: PieceType, count: number) {
    const next = { ...force, [type]: count };
    const id = ++sends.current;
    setSending(next);
    // The server's view arrives before its answer: once the last answer is in, show that.
    void send({ type: 'draft', force: next }).then(() => {
      if (sends.current === id) setSending(null);
    });
  }

  return (
    <section className={css.shop} aria-labelledby="draft-force">
      <h2 id="draft-force" className={css.sub}>
        Your Force
      </h2>
      <dl className={css.totals}>
        <div>
          <dt>Budget left</dt>
          <dd data-testid="budget-left">
            {left} <small>of {budget}</small>
          </dd>
        </div>
        <div>
          <dt>Pieces</dt>
          <dd data-testid="force-size">
            {size} <small>of {cap}</small>
          </dd>
        </div>
      </dl>
      <ul className={css.pieces} style={{ '--pc': `var(--${colour})` } as never}>
        {PIECE_TYPES.map((type) => {
          const count = force[type];
          return (
            <li key={type} data-testid={`buy-${type}`}>
              <svg viewBox="-0.5 -0.5 1 1" className={css.piece} aria-hidden="true">
                <PieceShape type={type} />
              </svg>
              <span className={css.kind}>{type}</span>
              <span className={css.price}>{costs[type]}</span>
              <button
                className={css.step}
                onClick={() => set(type, count - 1)}
                disabled={locked || count === 0}
                aria-label={`One ${type} fewer`}
              >
                −
              </button>
              <output className={css.count} aria-label={`${type}s in your Force`}>
                {count}
              </output>
              <button
                className={css.step}
                onClick={() => set(type, count + 1)}
                disabled={
                  locked ||
                  costs[type] > left ||
                  size >= cap ||
                  (type === 'king' && kings !== null && count >= kings)
                }
                aria-label={`One ${type} more`}
              >
                +
              </button>
            </li>
          );
        })}
      </ul>
      {locked ? (
        <button
          className={css.secondary}
          onClick={() => void send({ type: 'ready', ready: false })}
        >
          Change my Force
        </button>
      ) : (
        <button
          className={css.primary}
          onClick={() => void send({ type: 'ready', ready: true })}
          disabled={size === 0 || blocked !== null}
        >
          Ready
        </button>
      )}
      <p className={css.note}>
        {locked
          ? 'Your Force is locked. You can change it until the last Player is Ready.'
          : `${blocked ? `${blocked}. ` : ''}Budget you do not spend is lost.`}
      </p>
    </section>
  );
}
