import { useSyncExternalStore } from 'react';
import { connectionStore } from './socket.ts';

export function useConnection() {
  return useSyncExternalStore(connectionStore.subscribe, connectionStore.get);
}
