import { useState } from 'react';
import type { PlayerView } from '../../rules/index.ts';
import { send } from '../socket.ts';
import css from './Rejoin.module.css';

/**
 * For a device that is not playing: the Players whose own devices are away, to rejoin as one of
 * them by name.
 */
export function Rejoin({ view }: { view: PlayerView }) {
  const [error, setError] = useState<string | null>(null);
  const away = view.players.filter((p) => p.away !== null);
  if (view.you !== null || away.length === 0) return null;

  async function rejoin(name: string) {
    const result = await send({ type: 'rejoin', name });
    setError(result.ok ? null : (result.error ?? 'That did not work'));
  }

  return (
    <aside className={css.rejoin} aria-label="Rejoin the game" data-testid="rejoin">
      <span>Were you playing? Rejoin as</span>
      {away.map((p) => (
        <button key={p.id} onClick={() => void rejoin(p.name)}>
          <span className={css.swatch} style={{ background: `var(--${p.colour})` }} />
          {p.name}
        </button>
      ))}
      {error ? (
        <span className={css.error} role="alert">
          {error}
        </span>
      ) : null}
    </aside>
  );
}
