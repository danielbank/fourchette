import { Draft } from './components/Draft.tsx';
import { Deploy } from './components/deploy/Deploy.tsx';
import { Game } from './components/Game.tsx';
import { Lobby } from './components/Lobby.tsx';
import { PieceShapes } from './components/board/PieceShapes.tsx';
import { Rejoin } from './components/Rejoin.tsx';
import { useConnection } from './useConnection.ts';

export function App() {
  const { view, server } = useConnection();
  if (!view) return <p style={{ padding: 24 }}>Connecting…</p>;
  return (
    <>
      <PieceShapes />
      <Rejoin view={view} />
      {!view.game ? (
        <Lobby view={view} server={server} />
      ) : view.phase === 'draft' ? (
        <Draft view={view} game={view.game} />
      ) : view.phase === 'deploy' ? (
        <Deploy view={view} game={view.game} />
      ) : (
        <Game view={view} game={view.game} />
      )}
    </>
  );
}
