import { Lobby } from './components/Lobby.tsx';
import { useConnection } from './useConnection.ts';

export function App() {
  const { view, server } = useConnection();
  if (!view) return <p style={{ padding: 24 }}>Connecting…</p>;
  return <Lobby view={view} server={server} />;
}
