import { useEffect, useState } from 'react';
import type { PlayerView } from '../../rules/index.ts';
import { connectionStore } from '../socket.ts';
import { clockText, timeLeft } from './clockText.ts';
import css from './Countdown.module.css';

const held = () => performance.now() - connectionStore.get().arrived;

/** The time left on the server's deadline, counting down; nothing when none is running. */
export function Countdown({ view, label }: { view: PlayerView; label?: string }) {
  const [left, setLeft] = useState(() => timeLeft(view, held()));
  useEffect(() => {
    const tick = () => setLeft(timeLeft(view, held()));
    tick();
    const timer = setInterval(tick, 200);
    return () => clearInterval(timer);
  }, [view]);
  if (left === null) return null;
  return (
    <span
      className={[css.clock, left <= 10_000 ? css.low : ''].join(' ')}
      role="timer"
      data-testid="countdown"
    >
      {label ? <span className={css.label}>{label} </span> : null}
      {clockText(left)}
    </span>
  );
}
