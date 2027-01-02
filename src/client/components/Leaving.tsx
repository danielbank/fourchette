import { useState } from 'react';
import type { Action, GameView, Player, PlayerView } from '../../rules/index.ts';
import { send } from '../socket.ts';
import { seated } from './seated.ts';
import css from './Leaving.module.css';

type Step = { kind: 'resign' } | { kind: 'pick' } | { kind: 'remove'; player: Player } | null;

const EFFECT = 'pieces leave the board and the score is kept.';

/** Resigning, and for the host removing a Player: each asked twice, since neither can be undone. */
export function Leaving({ view, game }: { view: PlayerView; game: GameView }) {
  const [step, setStep] = useState<Step>(null);
  const [error, setError] = useState<string | null>(null);
  if (view.phase === 'ended') return null;

  const inGame = seated(view, game).filter((_, seat) => !game.eliminated[seat]);
  const playing = inGame.some((p) => p.id === view.you);
  const others = view.you === view.hostId ? inGame.filter((p) => p.id !== view.you) : [];
  if (!playing && others.length === 0) return null;

  async function confirm(action: Action) {
    const result = await send(action);
    setError(result.ok ? null : (result.error ?? 'That did not work'));
    setStep(null);
  }

  return (
    <section className={css.leaving} aria-label="Leaving the game" data-testid="leaving">
      {step === null ? (
        <div className={css.row}>
          {playing ? (
            <button className={css.quiet} onClick={() => setStep({ kind: 'resign' })}>
              Resign
            </button>
          ) : null}
          {others.length > 0 ? (
            <button className={css.quiet} onClick={() => setStep({ kind: 'pick' })}>
              Remove a Player
            </button>
          ) : null}
        </div>
      ) : null}
      {step?.kind === 'resign' ? (
        <div className={css.ask} role="group" aria-label="Resign">
          <p>Resign? Your {EFFECT}</p>
          <div className={css.row}>
            <button className={css.danger} onClick={() => void confirm({ type: 'resign' })}>
              Resign
            </button>
            <button className={css.quiet} onClick={() => setStep(null)}>
              Keep playing
            </button>
          </div>
        </div>
      ) : null}
      {step?.kind === 'pick' ? (
        <div className={css.ask} role="group" aria-label="Remove a Player">
          <p>Remove which Player?</p>
          <div className={css.row}>
            {others.map((player) => (
              <button
                key={player.id}
                className={css.quiet}
                onClick={() => setStep({ kind: 'remove', player })}
              >
                {player.name}
              </button>
            ))}
            <button className={css.quiet} onClick={() => setStep(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {step?.kind === 'remove' ? (
        <div className={css.ask} role="group" aria-label={`Remove ${step.player.name}`}>
          <p>
            Remove {step.player.name}? Their {EFFECT}
          </p>
          <div className={css.row}>
            <button
              className={css.danger}
              onClick={() => void confirm({ type: 'remove', player: step.player.id })}
            >
              Remove {step.player.name}
            </button>
            <button className={css.quiet} onClick={() => setStep(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p className={css.error} role="alert">
          {error}
        </p>
      ) : null}
    </section>
  );
}
