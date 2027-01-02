/** Many simulated games, and what they add up to. */
import { MODES, type ModeId, type Result } from '../rules/index.ts';
import { playGame, type Outcome } from './play.ts';

/** Every player count the game supports. */
export const COUNTS = [2, 3, 4, 5, 6];

export interface RunSpec {
  /** Games per Mode and player count. */
  games: number;
  seed: number;
  modes?: ModeId[];
  /** How many plies a game may take, in place of what its Round limit allows. */
  maxPlies?: number;
  /** Called as each game finishes, for a caller that wants to show progress. */
  onGame?: (outcome: Outcome) => void;
}

export function runAll({ games, seed, modes, maxPlies, onGame }: RunSpec): Outcome[] {
  const outcomes: Outcome[] = [];
  for (const mode of modes ?? (Object.keys(MODES) as ModeId[])) {
    for (const players of COUNTS) {
      for (let game = 0; game < games; game++) {
        const outcome = playGame({ mode, players, seed: seed + outcomes.length, maxPlies });
        outcomes.push(outcome);
        onGame?.(outcome);
      }
    }
  }
  return outcomes;
}

const ENDINGS: [Result['reason'], string][] = [
  ['stalemate', 'Stalemate'],
  ['roundLimit', 'Round limit'],
  ['suddenDeath', 'Sudden Death'],
  ['lastPlayer', 'One left'],
  ['mode', 'Mode’s rule'],
];

const share = (part: number, whole: number) =>
  `${whole === 0 ? 0 : Math.round((100 * part) / whole)}%`;

function row(label: string, games: Outcome[]): string[] {
  const plies = games.reduce((sum, o) => sum + o.plies, 0);
  return [
    label,
    String(games.length),
    ...ENDINGS.map(([reason]) =>
      share(games.filter((o) => o.reason === reason).length, games.length),
    ),
    String(games.length === 0 ? 0 : Math.round(plies / games.length)),
  ];
}

function table(rows: string[][]): string {
  const widths = rows[0]!.map((_, col) => Math.max(...rows.map((r) => r[col]!.length)));
  return rows
    .map((r) =>
      r.map((text, col) => (col === 0 ? text.padEnd(widths[col]!) : text.padStart(widths[col]!))),
    )
    .map((r) => r.join('  ').trimEnd())
    .join('\n');
}

/** How the games ended, Mode by Mode and then by player count, and every problem found. */
export function report(outcomes: Outcome[]): string {
  const modes = [...new Set(outcomes.map((o) => o.mode))];
  const head = ['Games', ...ENDINGS.map(([, label]) => label), 'Plies'];
  const byMode = modes.map((mode) =>
    row(
      MODES[mode].name,
      outcomes.filter((o) => o.mode === mode),
    ),
  );
  const byCount = modes.flatMap((mode) =>
    [...new Set(outcomes.map((o) => o.players))].map((players) =>
      row(
        `${MODES[mode].name}, ${players}`,
        outcomes.filter((o) => o.mode === mode && o.players === players),
      ),
    ),
  );
  const early = modes.flatMap((mode) => {
    const games = outcomes.filter((o) => o.mode === mode && o.outAtStart > 0).length;
    return games === 0
      ? []
      : [`${MODES[mode].name}: a Player was out before anybody moved in ${games} games`];
  });
  const failed = outcomes.filter((o) => o.problems.length > 0);
  const problems =
    failed.length === 0
      ? `No problems found in ${outcomes.length} games.`
      : [
          `${failed.length} ${failed.length === 1 ? 'game' : 'games'} had problems:`,
          ...failed.flatMap((o) =>
            o.problems.map((p) => `  ${o.mode}, ${o.players} Players, seed ${o.seed}: ${p}`),
          ),
        ].join('\n');
  return [
    'How games ended, by Mode (share of games; mean plies)',
    table([['Mode', ...head], ...byMode]),
    '',
    'By Mode and player count',
    table([['Mode, Players', ...head], ...byCount]),
    '',
    ...(early.length > 0 ? [...early, ''] : []),
    problems,
  ].join('\n');
}
