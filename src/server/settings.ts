/**
 * The table's Settings as the host's shell gives them, until the lobby can choose them:
 * `MODE` (a Mode's id) and `ROUNDS` (the Round limit, or `none`). Anything else is refused by name.
 */
import { MODES, type ModeId, type Settings } from '../rules/index.ts';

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
  return settings;
}
