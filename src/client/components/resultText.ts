import type { Result } from '../../rules/index.ts';

const NAMES = new Intl.ListFormat('en', { type: 'conjunction' });

/** How a game ended, in words: who won, and what decided it. `names` are in seat order. */
export function resultText(
  result: Result,
  names: string[],
  suddenDeath: number,
): { headline: string; why: string } {
  const winners = result.winners.map((seat) => names[seat] ?? '');
  if (result.reason === 'stalemate') {
    return {
      headline: 'Stalemate: a draw',
      why: `${names[result.stuck ?? -1] ?? 'A Player'} had pieces but no legal move. Nobody wins.`,
    };
  }
  const shared = winners.length > 1;
  const headline = shared ? `${NAMES.format(winners)} share the win` : `${winners[0]} wins`;
  const why = {
    roundLimit: 'Ahead at the Round limit.',
    suddenDeath: shared
      ? `Still level after ${suddenDeath} Sudden Death Rounds.`
      : `Led alone after Sudden Death Round ${suddenDeath}.`,
    lastPlayer: 'One Player was left, and the scores decided it.',
    mode: result.why ?? '',
  }[result.reason];
  return { headline, why };
}
