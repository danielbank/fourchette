import type { GameView, Player, PlayerView } from '../../rules/index.ts';

/** Players in seat order. */
export function seated(view: PlayerView, game: GameView): Player[] {
  return game.seats.map((id) => view.players.find((p) => p.id === id)!);
}
