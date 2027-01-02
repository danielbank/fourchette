/** What the Draft and the Deployment are counting down to. */
export const setupLabel = (game: { setupGrace: number | null }) =>
  game.setupGrace === null ? 'Setup Timer' : 'Waiting for away Players';

/** Time as a Clock shows it: minutes and seconds, a started second still showing. */
export function clockText(ms: number): string {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * How long until the server's deadline. A device's own clock may be wrong, so it only measures
 * how long it has had the view: the server said what time it was when it sent it.
 */
export function timeLeft(
  view: { now: number; deadline: number | null },
  held: number,
): number | null {
  return view.deadline === null ? null : Math.max(0, view.deadline - view.now - held);
}
