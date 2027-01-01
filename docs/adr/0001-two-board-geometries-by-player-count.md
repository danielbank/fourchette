# Two board geometries, chosen by player count

Every player needs their own home side, and no single regular cell shape gives equal seats at every count from 2 to 6: squares are fair only at 2 and 4, hexagons only at 2, 3 and 6. We use square cells at 2 players (the ordinary 8×8 board) and 4 players (14×14 with each 3×3 corner blocked), and hexagon cells on a six-sided board at 3, 5 and 6 players. Squares were chosen wherever they work because pieces then move exactly as in chess; hexagons cover the counts squares cannot.

## Considered Options

- **Hexagon cells at every player count.** One set of piece moves, but 2 and 4 players would lose the original chessboard, and 4 players would sit as two unequal pairs.
- **Warped squares wrapped round a centre point**, one board per player count. Equal seats at every count and ordinary chess away from the centre, but twice the player count of cells meet at one point, needing special rules for diagonals, knights and kings there. Rejected after a clickable prototype as adding no value.
- **Walling off the spare side with barriers at 5 players.** Rejected: it takes too many cells out of play and leaves part of the board nearly unreachable. The spare side stays open.

## Consequences

- Pieces move differently depending on player count: a rook has four directions on squares and six on hexagons, and a hexagon board needs three bishops to cover every cell. Piece costs and pawn rules must be settled for both boards.
- Five players have unequal seats: two have one neighbour and three have two.
- The rules engine must treat the board as an abstraction that both geometries implement.
