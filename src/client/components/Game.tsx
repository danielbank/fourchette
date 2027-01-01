import { createBoard } from '../../rules/index.ts';
import type { GameView, Player, PlayerView } from '../../rules/index.ts';
import { send } from '../socket.ts';
import { Board } from './board/Board.tsx';
import css from './Game.module.css';

const NAMES = new Intl.ListFormat('en', { type: 'conjunction' });

/** Players in seat order. */
function seated(view: PlayerView, game: GameView): Player[] {
  return game.seats.map((id) => view.players.find((p) => p.id === id)!);
}

export function Game({ view, game }: { view: PlayerView; game: GameView }) {
  const players = seated(view, game);
  const board = createBoard(game.seats.length);
  const over = view.phase === 'ended';
  const mover = players[game.turn];
  const yours = game.yourSeat === game.turn;
  const out = game.yourSeat !== null && game.eliminated[game.yourSeat];
  const waiting = out ? `You are out. ${mover?.name} to move` : `${mover?.name} to move`;
  const status = over ? 'Game over' : yours ? 'Your move' : waiting;

  return (
    <div className={css.game}>
      <div className={css.play}>
        <div className={css.boardwrap}>
          <Board
            board={board}
            pieces={game.pieces}
            seats={players}
            viewFrom={game.yourSeat ?? 0}
            moves={over ? [] : game.moves}
            lastMove={game.lastMove}
            onMove={({ from, to, target, zig, promote }) =>
              void send({ type: 'move', from, to, target, zig, promote })
            }
          />
        </div>
      </div>
      <aside className={css.rail}>
        <div>
          <h1>Body Count</h1>
          <div className={css.meta}>
            Round {game.round} of {view.settings.roundLimit} · {players.length} players
          </div>
        </div>
        <div className={css.turn} aria-live="polite" data-testid="status">
          {status}
        </div>
        <ol className={css.scores} aria-label="Scoreboard">
          {players.map((p, seat) => (
            <li
              key={p.id}
              className={[
                !over && seat === game.turn ? css.on : '',
                game.eliminated[seat] ? css.out : '',
              ].join(' ')}
              data-testid="score"
            >
              <span className={css.swatch} style={{ background: `var(--${p.colour})` }} />
              <span className={css.name}>{p.name}</span>
              {seat === game.yourSeat ? <span className={css.tag}>you</span> : null}
              {game.eliminated[seat] ? <span className={css.tag}>out</span> : null}
              <span className={css.pts}>{game.scores[seat]}</span>
            </li>
          ))}
        </ol>
        {over ? <Ranking view={view} game={game} players={players} /> : null}
        {over ? null : (
          <p className={css.note}>
            {game.round === 1
              ? 'No piece may be captured in the first round.'
              : 'A capture scores the price of the piece taken.'}
          </p>
        )}
      </aside>
    </div>
  );
}

function Ranking({ view, game, players }: { view: PlayerView; game: GameView; players: Player[] }) {
  const ranking = game.ranking ?? [];
  const winners = ranking.filter((s) => s.rank === 1).map((s) => players[s.seat]?.name ?? '');
  return (
    <section className={css.ranking} aria-labelledby="ranking-title" data-testid="ranking">
      <h2 id="ranking-title">
        {winners.length === 1 ? `${winners[0]} wins` : `${NAMES.format(winners)} share the win`}
      </h2>
      <ol>
        {ranking.map((s) => (
          <li key={s.seat}>
            <span className={css.rank}>{s.rank}</span>
            <span
              className={css.swatch}
              style={{ background: `var(--${players[s.seat]?.colour})` }}
            />
            <span className={css.name}>{players[s.seat]?.name}</span>
            <span className={css.pts}>{s.score}</span>
          </li>
        ))}
      </ol>
      {view.you === view.hostId ? (
        <button className={css.primary} onClick={() => void send({ type: 'toLobby' })}>
          Back to the lobby
        </button>
      ) : (
        <p className={css.note}>Waiting for the host.</p>
      )}
    </section>
  );
}
