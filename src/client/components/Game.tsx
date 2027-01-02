import { createBoard, MODES, SUDDEN_DEATH_ROUNDS } from '../../rules/index.ts';
import type { GameView, Player, PlayerView } from '../../rules/index.ts';
import { send } from '../socket.ts';
import { Board } from './board/Board.tsx';
import { clockText } from './clockText.ts';
import { Countdown } from './Countdown.tsx';
import { Leaving } from './Leaving.tsx';
import { modeName, modeNote } from './modeText.ts';
import { resultText } from './resultText.ts';
import { seated } from './seated.ts';
import css from './Game.module.css';

export function Game({ view, game }: { view: PlayerView; game: GameView }) {
  const players = seated(view, game);
  const board = createBoard(game.seats.length);
  const mode = MODES[view.settings.mode];
  const over = view.phase === 'ended';
  const mover = players[game.turn];
  const yours = game.yourSeat === game.turn;
  const out = game.yourSeat !== null && game.eliminated[game.yourSeat];
  const waiting = out ? `You are out. ${mover?.name} to move` : `${mover?.name} to move`;
  const checked = game.yourSeat !== null && game.inCheck?.[game.yourSeat] === true;
  const yourMove = checked ? 'Your move: you are in check' : 'Your move';
  const status = over ? 'Game over' : yours ? yourMove : waiting;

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
            reveal={over}
            hill={mode.hill}
            owners={game.owners}
            onMove={({ from, to, target, zig, promote }) =>
              void send({ type: 'move', from, to, target, zig, promote })
            }
          />
        </div>
      </div>
      <aside className={css.rail}>
        <div>
          <h1>{modeName(view.settings)}</h1>
          <div className={css.meta}>
            {game.suddenDeath > 0
              ? `Sudden Death: extra Round ${game.suddenDeath} of ${SUDDEN_DEATH_ROUNDS}`
              : view.settings.roundLimit === null
                ? `Round ${game.round}`
                : `Round ${game.round} of ${view.settings.roundLimit}`}{' '}
            · {players.length} players
          </div>
        </div>
        <div className={css.turn}>
          <span aria-live="polite" data-testid="status">
            {status}
          </span>
          {game.banks ? null : <Countdown view={view} />}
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
              {!over && !game.eliminated[seat] && p.away !== null ? (
                <span className={css.tag} data-testid="away">
                  away
                </span>
              ) : null}
              {!over && game.inCheck?.[seat] ? (
                <span className={css.check} data-testid="check">
                  check
                </span>
              ) : null}
              {game.onHill?.[seat] ? (
                <span className={css.onHill} data-testid="on-hill">
                  {game.onHill[seat]} on the Hill
                </span>
              ) : null}
              {game.kingRows && !game.eliminated[seat] ? (
                <span
                  className={game.kingRows[seat] === 0 ? css.onHill : css.holds}
                  data-testid="king-rows"
                >
                  {kingRowsText(game.kingRows[seat] ?? null)}
                </span>
              ) : null}
              {game.owners ? (
                <span className={css.holds} data-testid="regions-owned">
                  {regionsText(game.owners.filter((owner) => owner === seat).length)}
                </span>
              ) : null}
              {game.banks ? (
                <span className={css.bank} data-testid="bank">
                  {!over && seat === game.turn ? (
                    <Countdown view={view} />
                  ) : (
                    clockText(game.banks[seat] ?? 0)
                  )}
                </span>
              ) : null}
              {mode.scoreless ? null : <span className={css.pts}>{game.scores[seat]}</span>}
            </li>
          ))}
        </ol>
        {over ? <Ranking view={view} game={game} players={players} /> : null}
        {over ? null : <p className={css.note}>{modeNote(view.settings, game)}</p>}
        <Leaving view={view} game={game} />
      </aside>
    </div>
  );
}

/** How near a Player's nearest king is to a Back Row it could win on. */
function kingRowsText(rows: number | null): string {
  if (rows === null) return 'no king';
  if (rows === 0) return 'king on a Back Row';
  return `${rows} ${rows === 1 ? 'row' : 'rows'} to go`;
}

const regionsText = (n: number) => `${n} ${n === 1 ? 'Region' : 'Regions'}`;

function Ranking({ view, game, players }: { view: PlayerView; game: GameView; players: Player[] }) {
  const ranking = game.ranking ?? [];
  const drawn = game.result?.reason === 'stalemate';
  const { headline, why } = game.result
    ? resultText(
        game.result,
        players.map((p) => p.name),
        game.suddenDeath,
      )
    : { headline: 'Game over', why: '' };
  return (
    <section className={css.ranking} aria-labelledby="ranking-title" data-testid="ranking">
      <h2 id="ranking-title">{headline}</h2>
      {why ? <p className={css.why}>{why}</p> : null}
      <ol>
        {ranking.map((s) => (
          <li key={s.seat}>
            <span className={css.rank}>{drawn ? '–' : s.rank}</span>
            <span
              className={css.swatch}
              style={{ background: `var(--${players[s.seat]?.colour})` }}
            />
            <span className={css.name}>{players[s.seat]?.name}</span>
            {game.eliminated[s.seat] ? <span className={css.tag}>out</span> : null}
            {MODES[view.settings.mode].scoreless ? null : (
              <span className={css.pts}>{s.score}</span>
            )}
          </li>
        ))}
      </ol>
      <p className={css.why}>Every pawn’s Target is now shown on the board.</p>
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
