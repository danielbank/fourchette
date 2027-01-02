/** `npm start` entry: serve the built client and the game on one port. */
import { fileURLToPath } from 'node:url';
import { lanHosts, startServer } from './app.ts';
import { settingsFromEnv } from './settings.ts';

const port = Number(process.env.PORT ?? 3000);
const clientDir = fileURLToPath(new URL('../../dist/client', import.meta.url));
const server = await startServer({ port, clientDir, settings: settingsFromEnv(process.env) });
const host = lanHosts()[0];
console.log(`Fourchette is up on ${server.url}`);
if (host) console.log(`Players on the same network join at http://${host}:${server.port}`);
