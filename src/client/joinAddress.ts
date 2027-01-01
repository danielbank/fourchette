import type { ServerInfo } from '../server/app.ts';

/**
 * The address another device on the network should open. A page opened as localhost is no use
 * to anyone else, so it is swapped for this machine's network address on the same port.
 */
export function joinAddress(
  location: { protocol: string; hostname: string; port: string },
  server: ServerInfo | null,
): string {
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const host = local ? (server?.lanHosts[0] ?? location.hostname) : location.hostname;
  return `${location.protocol}//${host}${location.port ? `:${location.port}` : ''}`;
}
