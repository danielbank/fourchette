import { MODES, SUDDEN_DEATH_ROUNDS, type Settings } from '../../rules/index.ts';

/** The Mode's name, as every screen titles the game. */
export const modeName = (settings: Settings): string => MODES[settings.mode].name;

/** The Mode in a sentence or two, for the lobby: how it is scored and how it is won. */
export function modeBlurb(settings: Settings): string {
  const rounds =
    settings.roundLimit === null ? 'No Round limit.' : `${settings.roundLimit} rounds.`;
  switch (settings.mode) {
    case 'kingOfTheHill':
      return `${rounds} Start your turn with the most on the Hill to score a point. A king counts two.`;
    case 'lastManOnTheHill':
      return `${rounds} Nothing is scored. After the last round, the first Player to start a turn alone on the Hill wins.`;
    case 'territories':
      return `${rounds} Start your turn as the only Player in a Region to own it. Every Region you own scores a point each turn.`;
    case 'reverseCaptureTheFlag':
      return `${rounds} Start your turn with a king on another Player's Back Row to win. Pawns may promote to kings.`;
    case 'classicChess':
      return `${rounds} Never leave your last king attacked. A Player mated at the start of their turn is out, and the last one left wins.`;
    case 'bodyCount':
      return `${rounds} A capture scores the price of the piece taken.`;
  }
}

/** The rule worth having in front of you right now. */
export function modeNote(settings: Settings, at: { round: number; suddenDeath: number }): string {
  if (at.round === 1) return 'No piece may be captured in the first round.';
  switch (settings.mode) {
    case 'kingOfTheHill':
      return 'Start your turn with the most on the Hill to score a point. A king counts two.';
    case 'lastManOnTheHill':
      return at.suddenDeath > 0
        ? `Start your turn alone on the Hill to win. After ${SUDDEN_DEATH_ROUNDS} extra Rounds, the most on the Hill wins.`
        : `Nothing is scored. After Round ${settings.roundLimit}, the first Player to start a turn alone on the Hill wins.`;
    case 'territories':
      return 'Start your turn as the only Player in a Region to own it. Every Region you own scores a point each turn, and owning them all wins.';
    case 'reverseCaptureTheFlag':
      return at.suddenDeath > 0
        ? "Start your turn with a king on another Player's Back Row to win. Otherwise the nearest king wins when a Round ends."
        : `Start your turn with a king on another Player's Back Row to win. After Round ${settings.roundLimit}, the nearest king wins.`;
    case 'classicChess':
      return 'Never leave your last king attacked. A Player mated at the start of their turn is out, and the last one left wins.';
    case 'bodyCount':
      return 'A capture scores the price of the piece taken.';
  }
}
