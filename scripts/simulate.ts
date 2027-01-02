/**
 * `npm run simulate`: random bots play whole games in every Mode at every player count, with
 * the invariants checked after every action. Fails if any game crashed, did not end or broke one.
 *
 *   npm run simulate -- --games 50 --seed 7 --mode classicChess
 */
import { parseArgs } from 'node:util';
import { MODES, type ModeId } from '../src/rules/index.ts';
import { COUNTS, report, runAll } from '../src/sim/run.ts';

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '20' },
    seed: { type: 'string', default: '1' },
    mode: { type: 'string', multiple: true },
    'max-plies': { type: 'string' },
  },
});

const games = Number(values.games);
const seed = Number(values.seed);
if (!Number.isInteger(games) || games < 1) throw new Error('--games must be a whole number');
if (!Number.isInteger(seed)) throw new Error('--seed must be a whole number');
for (const mode of values.mode ?? []) {
  if (!Object.hasOwn(MODES, mode))
    throw new Error(`--mode must be one of: ${Object.keys(MODES).join(', ')}`);
}
const modes = (values.mode as ModeId[] | undefined) ?? (Object.keys(MODES) as ModeId[]);

const began = Date.now();
console.log(
  `${games} games of each of ${modes.length} Modes at ${COUNTS.join(', ')} Players, from seed ${seed}\n`,
);
const maxPlies = values['max-plies'] === undefined ? undefined : Number(values['max-plies']);
const outcomes = runAll({ games, seed, modes, maxPlies });
console.log(report(outcomes));
console.log(`\n${((Date.now() - began) / 1000).toFixed(1)} s`);
if (outcomes.some((o) => o.problems.length > 0)) process.exitCode = 1;
