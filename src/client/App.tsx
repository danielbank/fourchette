import { Game } from './components/Game.tsx';
import { Lobby } from './components/Lobby.tsx';
import { PieceShapes } from './components/board/PieceShapes.tsx';
import { useConnection } from './useConnection.ts';

export function App() {
  const { view, server } = useConnection();
  if (!view) return <p style={{ padding: 24 }}>Connecting…</p>;
  return (
    <>
      <PieceShapes />
      {view.game ? <Game view={view} game={view.game} /> : <Lobby view={view} server={server} />}
    </>
  );
}
