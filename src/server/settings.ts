/**
 * The table's Settings as the host's shell gives them, until the lobby can choose them:
 * `MODE` (a Mode's id), `ROUNDS` (the Round limit, or `none`), `CLOCK` (a Clock's id) and
 * `SETUP_TIMER` (minutes for the Draft and again for the Deployment, or `off`). Anything else is
 * refused by name.
 */
import { CLOCKS, MODES, type ModeId, type Settings } from '../rules/index.ts';

const MINUTE = 60_000;

export function settingsFromEnv(env: Record<string, string | undefined>): Partial<Settings> {
  const settings: Partial<Settings> = {};
  if (env.MODE) {
    if (!Object.hasOwn(MODES, env.MODE))
      throw new Error(`MODE must be one of: ${Object.keys(MODES).join(', ')}`);
    settings.mode = env.MODE as ModeId;
  }
  if (env.ROUNDS) {
    const rounds = env.ROUNDS === 'none' ? null : Number(env.ROUNDS);
    if (rounds !== null && (!Number.isInteger(rounds) || rounds < 1))
      throw new Error('ROUNDS must be a whole number, or none');
    settings.roundLimit = rounds;
  }
  if (env.CLOCK) {
    if (!Object.hasOwn(CLOCKS, env.CLOCK))
      throw new Error(`CLOCK must be one of: ${Object.keys(CLOCKS).join(', ')}`);
    settings.clock = CLOCKS[env.CLOCK as keyof typeof CLOCKS];
  }
  if (env.SETUP_TIMER) {
    const minutes = env.SETUP_TIMER === 'off' ? null : Number(env.SETUP_TIMER);
    if (minutes !== null && !(minutes > 0))
      throw new Error('SETUP_TIMER must be a number of minutes, or off');
    settings.setupTimer = minutes === null ? null : minutes * MINUTE;
  }
  return settings;
}
