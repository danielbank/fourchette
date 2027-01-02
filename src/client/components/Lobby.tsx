import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { COLOURS, MAX_NAME_LENGTH, MAX_PLAYERS } from '../../rules/index.ts';
import type { Colour, PlayerView } from '../../rules/index.ts';
import type { ServerInfo } from '../../server/app.ts';
import { joinAddress } from '../joinAddress.ts';
import { send } from '../socket.ts';
import { modeBlurb, modeName } from './modeText.ts';
import css from './Lobby.module.css';

export function Lobby({ view, server }: { view: PlayerView; server: ServerInfo | null }) {
  const address = joinAddress(window.location, server);
  const joined = view.you !== null;
  return (
    <main className={css.lobby}>
      <header className={css.head}>
        <h1>Fourchette</h1>
        <p className={css.dim}>A chess party game for two to six.</p>
      </header>

      <section className={css.card} aria-labelledby="players-title">
        <h2 id="players-title">
          At the table{' '}
          <span className={css.count}>
            {view.players.length} of {MAX_PLAYERS}
          </span>
        </h2>
        {view.players.length === 0 ? (
          <p className={css.dim}>Nobody yet. The first to join hosts the game.</p>
        ) : (
          <ol className={css.players}>
            {view.players.map((p) => (
              <li key={p.id} data-testid="player">
                <span className={css.swatch} style={{ background: `var(--${p.colour})` }} />
                <span className={css.name}>{p.name}</span>
                {p.id === view.hostId ? <span className={css.tag}>host</span> : null}
                {p.id === view.you ? <span className={css.tag}>you</span> : null}
                {p.away === null ? null : <span className={css.tag}>away</span>}
              </li>
            ))}
          </ol>
        )}
      </section>

      {joined ? <StartCard view={view} /> : <JoinForm view={view} />}

      <section className={css.card} aria-labelledby="share-title">
        <h2 id="share-title">Bring a friend</h2>
        <p className={css.dim}>On the same network, scan this or open the address.</p>
        <div className={css.share}>
          <QRCodeSVG
            value={address}
            size={148}
            bgColor="#fbf7ec"
            fgColor="#2a1f14"
            title={`QR code for ${address}`}
          />
          <a className={css.address} href={address} data-testid="address">
            {address.replace(/^https?:\/\//, '')}
          </a>
        </div>
      </section>
    </main>
  );
}

function StartCard({ view }: { view: PlayerView }) {
  const [error, setError] = useState<string | null>(null);
  const host = view.you === view.hostId;
  async function start() {
    const res = await send({ type: 'start' });
    setError(res.ok ? null : (res.error ?? 'Could not start'));
  }
  return (
    <section className={css.card} aria-labelledby="game-title">
      <h2 id="game-title">{modeName(view.settings)}</h2>
      <p className={css.dim}>{modeBlurb(view.settings)}</p>
      {host ? (
        <>
          <button className={css.primary} disabled={view.startBlocked !== null} onClick={start}>
            Start the game
          </button>
          {view.startBlocked ? <p className={css.dim}>{view.startBlocked}</p> : null}
          {error ? (
            <p className={css.error} role="alert">
              {error}
            </p>
          ) : null}
        </>
      ) : (
        <p className={css.dim}>Waiting for the host to start.</p>
      )}
    </section>
  );
}

function JoinForm({ view }: { view: PlayerView }) {
  const taken = new Set(view.players.map((p) => p.colour));
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<Colour | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A colour someone else took while this Player was choosing is no longer theirs.
  const colour = picked && !taken.has(picked) ? picked : null;
  const full = view.players.length >= MAX_PLAYERS;

  async function join(e: FormEvent) {
    e.preventDefault();
    if (!colour) return setError('Pick a colour');
    const res = await send({ type: 'join', name, colour });
    setError(res.ok ? null : (res.error ?? 'Could not join'));
  }

  if (full) {
    return (
      <section className={css.card}>
        <h2>The table is full</h2>
      </section>
    );
  }
  return (
    <form className={css.card} onSubmit={join} aria-labelledby="join-title">
      <h2 id="join-title">Join</h2>
      <label className={css.field}>
        <span>Your name</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          enterKeyHint="go"
          required
        />
      </label>
      <fieldset className={css.colours}>
        <legend>Your colour</legend>
        {COLOURS.map((c) => (
          <label key={c} className={css.colour} style={{ '--pc': `var(--${c})` } as never}>
            <input
              type="radio"
              name="colour"
              value={c}
              checked={colour === c}
              disabled={taken.has(c)}
              onChange={() => setPicked(c)}
            />
            <span className={css.dot} />
            <span className={css.colourName}>{c}</span>
          </label>
        ))}
      </fieldset>
      {error ? (
        <p className={css.error} role="alert">
          {error}
        </p>
      ) : null}
      <button className={css.primary} type="submit">
        Take a seat
      </button>
    </form>
  );
}
