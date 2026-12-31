# Prior art for chess on non-square and multi-sided boards

Research for issue #2. Question: which existing chess variants put more than two players, or non-square cells, on one board; how does each define the outline, the six pieces' moves and the pawn's direction; and which constructions extend cleanly across 2 to 6 players with one home side each?

Researched 2026-12-31.

## Short answer

No published construction covers 2 to 6 players with one home side each without a visible compromise. Three families come closest:

1. **Hexagonal cells on a hexagonal outline** (Gliński, McCooey, Wellisch, Baxter, Chexs, Echexs, Chexx). The pieces have settled, well-liked moves. The board is rotationally fair only for 2, 3 and 6 players. Every published 4- and 5-player hex game leaves sides or corners of the hexagon empty.
2. **Warped quadrilaterals around a centre point** (the 96-cell three-player board, generalised by Sprute's Multischach to any player count). Orthodox armies and moves survive unchanged away from the centre, and the 2-player case is ordinary chess. The cost is a centre singularity that gets worse with every added player.
3. **Polar boards** (3 Man Chess, Chez). Rings and sectors scale to any player count and the outline is all home sides, but the board needs extra border rules and the centre is a void.

For Fourchette's two candidates this means: approach (a), one cell shape, cannot be made fair at 4 and 5 players on a regular lattice; approach (b), a warped-square construction per count, works at every count but must settle the centre rules and the pawn's reach.

## Sources and their limits

- Primary and high-trust sources used: the inventor's or publisher's rules where reachable (3 Man Chess rulebook, Duchess rules, Zubrin's patent), rule pages of sites that host the games (Green Chess, 3Chess, Chess.com), D. B. Pritchard's *Classified Encyclopedia of Chess Variants* (2007, ed. Beasley) chapters 37 and 38, John Savard's quadibloc pages, and Wikipedia with its citations.
- **chessvariants.com could not be read.** It returned HTTP 403 to the fetcher, and the Internet Archive was unavailable. Its pages for Gliński, McCooey, Shafran, Chexs, Echexs, Zubrin's game, 3 Man Chess and Solar Chess are therefore cited only through Wikipedia, Pritchard or search-result summaries. Those items are marked "not read directly" below.
- Statements marked **Inference** are my own geometric reasoning from the cited constructions, not claims found in a source.

## Comparison at a glance

| Variant | Players | Cell | Outline | Cells | Bishops / pawns per side | Pawn advance | Pawn capture | Promotion |
|---|---|---|---|---|---|---|---|---|
| Gliński | 2 | hexagon | regular hexagon, 6 per side, players at opposite corners | 91 | 3 / 9 | 1 straight ahead through an edge | 1 step forward at 60 degrees, a rook direction | far edges of the board |
| McCooey | 2 | hexagon | as Gliński | 91 | 3 / 7 | as Gliński | 1 step diagonally forward, a bishop direction | far two edges |
| Shafran | 2 | hexagon | irregular hexagon, 9 files, 10 ranks | 70 | not stated in sources read | up to 3 steps first move, to mid-board | diagonally forward | far two edges |
| De Vasa | 2 | hexagon | rhombus, ranks in straight rows | 81 | not stated | 2 forward rook directions | forward bishop directions | not stated |
| Wellisch | 3 | hexagon | regular hexagon, armies along sides | 91 | 0 / 8 (extra knight) | 2 forward directions | same as advance | end row, to a lost piece |
| Baxter | 3 | hexagon | regular hexagon, 9 per side | 217 | 3 / 10 | 2 forward directions | 1 step as bishop, 3 options | not stated |
| Chexs / Echexs | 2 to 6 | hexagon | hexagon, 6 per side (2 to 3 players) or 9 per side (4 to 6) | 91 / 217 | Echexs 3 / 7 | forward away from home corner | Chexs: across edges | not read directly |
| Chexx | 2 to 6 | hexagon | regular hexagon | 169 | orthodox sets | direction marked on each pawn | not stated | centre cell |
| Three-player 96 board (Zubrin, Dreier-Schach, Yalta, Three-Man Chess) | 3 | warped quadrilateral | hexagon, 8 cells per side | 96 | 2 / 8 | along the file, bending at seams | diagonal, with a choice at the centre | either opponent's back rank |
| Multischach | any | warped quadrilateral | polygon with twice as many sides as players | 32 per player | 2 / 8 | not stated | not stated | not stated |
| Savard five-player | 5 or 2 | warped quadrilateral | pentagon, 8 or 10 per side | not stated | see text | forward | diagonal, not through the centre | two sides most nearly opposite |
| 3 Man Chess | 3 | annular quadrilateral | circle, 24 files by 6 ranks | 144 | 2 / 8 | inward through the centre | diagonal | far first rank |
| Four-player (Chess.com) | 4 | square | 8x8 plus four 8x3 wings | 160 | 2 / 8 | straight ahead | diagonal | own 8th rank in free-for-all, 11th in teams |
| Duchess | 2 to 6 | square, bent at the hub | hexagonal hub with six 5x4 flaps | not stated | adds fairy pieces | any rook direction | any diagonal | the central Vortex |
| Dekle Triangular Chess | 2 | triangle | hexagon | 96 | 2 / 11 | straight ahead, alternately through edge and vertex | the two cells beside the one ahead | last rank |
| Kirkpatrick Hex Chess | 2 to 6 | triangle | hexagon | 150 | 2 / 7 (2 queens) | 1 step through an apex | diagonal or straight ahead | any board edge |

Sources for each row are given in the sections below.

## Hexagonal cells

### Geometry shared by all hex variants

On a hex grid there are six edge directions and six vertex directions. Green Chess states the standard mapping: rooks "can move in six natural directions, in straight lines"; bishops move along the lines through vertices and stay on one of three cell colours, so "Three bishops are needed to access every field of the board"; the queen has 12 directions; the king steps one cell in any of the 12; the knight reaches 12 cells that "lay in a circular shape", and it can triangulate, returning to its start in three moves. (https://greenchess.net/rules.php?type=hex-board)

Two consequences that Wikipedia records for Gliński's game carry over to every hex variant: three bishops "can never defend each other", and king plus two knights can force mate. (https://en.wikipedia.org/wiki/Hexagonal_chess)

### Gliński (1936, launched 1949)

- **Board.** Regular hexagon of 91 cells in three colours, 6 cells per side. The two armies are grouped around opposite corners. (https://en.wikipedia.org/wiki/Hexagonal_chess)
- **Army.** Orthodox set plus one bishop and one pawn: three bishops, nine pawns. (https://greenchess.net/rules.php?v=glinski)
- **Pieces.** As in the shared geometry above. The king moves to all 12 neighbours.
- **Pawn.** One cell straight ahead. Double step from its own start cell or from any friendly pawn's start cell. Captures one cell forward at 60 degrees to the file, which is a rook direction, so capture is not diagonal. En passant exists. Promotes on the far edges. No castling.
- **Stalemate.** Scores three quarters to one quarter rather than a draw.
- **Reception.** "probably the most widely played of the hexagonal chess games", with over half a million players at one point per Wikipedia.

### McCooey (1978 to 1979)

- **Board and pieces.** Same board and piece moves as Gliński.
- **Differences.** Seven pawns instead of nine; pawns capture diagonally forward, in bishop directions; the centre-file pawn has no double step; stalemate is a draw. (https://en.wikipedia.org/wiki/Hexagonal_chess, https://greenchess.net/rules.php?v=mccooey)
- **Known flaw.** The centre-file pawns are undefended in the opening array, which allows a smothered mate by a knight, though Wikipedia says this would rarely occur.
- **Reception.** A letter in *Abstract Games* issue 8 reportedly calls McCooey's game the clear winner among hex variants and finds Gliński's orthogonal pawn capture hard to justify. Not read directly; the PDF exceeded the fetcher's size limit. (https://www.abstractgames.org/uploads/1/1/6/4/116462923/abstract_games_issue_8.pdf)

### Shafran (1939)

- **Board.** Irregular hexagon of 70 cells, nine files and ten ranks. (https://en.wikipedia.org/wiki/Hexagonal_chess)
- **Pieces.** As Gliński.
- **Pawn.** Captures diagonally forward like McCooey. The first move may carry a pawn as far as the middle of its file, so centre pawns get a triple step, others a double step and edge pawns a single step. Promotes on the far two edges. (https://greenchess.net/rules.php?v=shafran)
- **Castling.** Allowed, long or short, to either side, though Wikipedia notes it "does not typically increase the king's safety".
- **Stalemate.** A draw.

### De Vasa (1953) and Brusky (1966): the rotated orientation

These turn the grid 90 degrees so that cells line up in straight ranks parallel to the home side. A pawn then has two forward rook directions for moving and forward bishop directions for capturing. Savard describes this for De Vasa: "A Pawn has two choices of forwards single-step Rook move, for moving without capturing, and three choices of forwards single-step Bishop move for capturing only." (http://www.quadibloc.com/chess/ch0402.htm)

Brusky needs an extra blocking rule because of the two forward directions: an enemy piece blocking one forward direction blocks the other too. (https://en.wikipedia.org/wiki/Hexagonal_chess)

This orientation matters for Fourchette because it is the one in which a hex pawn has a built-in left or right choice on every move.

### Three players on hexes

- **Wellisch (1912).** 91-cell hexagon, armies along three sides. Pritchard: Wellisch "dodges the problem of the extra bishop, necessary for complete coverage of the board, by doing without bishops altogether". Knights move to the nearest cell of the same colour, the queen is rook plus knight, the king moves to adjacent hexes only. The pawn "moves one cell forward (two directions), captures in same manner", with no double step. Captured armies change owner and "Pawns taken over keep their direction of movement". (https://www.jsbeasley.co.uk/encyc/333341.pdf, http://www.quadibloc.com/chess/ch0402.htm)
- **Baxter (1964).** 217 hexes, nine per side, three colours, 19 men a side including a third bishop and ten pawns. The pawn moves "in either of the two forward directions" and "captures forward one cell as a B (three options, with exception of perimeter pawns)". (Pritchard ch. 37)
- **Patton's Tri-Chess (1975).** 217 hexes, third bishop, two extra pawns. Pritchard calls it "A survivor amongst three-player variants, where life is usually short and sour."
- **Hexchess Inc (1975).** 127 hexes, two bishops only, corner arrays. Pritchard's judgement: "The absence of a third bishop and the pawn's long march to queen detract from the game."
- **Hyperchess (Groman).** Shows outline trimming: a hexagon with alternate sides of 8 and 5, minus notches, giving 97 cells with the three short sides as bases. (Pritchard ch. 37)

### Four to six players on hexes

- **Chexs (Kennedy)** and **Echexs (Cazaux, 1998).** Up to six players; 91 cells for two or three, 217 for four to six. Armies sit in corners. Echexs gives each player three bishops and seven pawns. A mating player inherits the loser's army. (https://en.wikipedia.org/wiki/Hexagonal_chess; rule pages at chessvariants.com not read directly.)
- **Chexx (1983).** 169-cell hexagon, 2 to 6 players with orthodox sets. "Pawns have toothpicks stuck through them to indicate direction of movement and promote in centre cell." (https://www.jsbeasley.co.uk/encyc/342355.pdf)
- **Plex (1987).** 229-cell six-pointed star; Pritchard notes "Cut-throat possible, but two-player or two-team recommended."
- **Shaolin Sovereign Chess (1996).** 2, 3 or 6 players only, on 69, 94 and 271 cells. Starts with two bishops; a third is earned by getting a pawn to the centre hex. (Pritchard ch. 38)
- **Savard** on his own hex design: "Four players would leave two points unoccupied". (http://www.quadibloc.com/chess/ch0402.htm)

None of these gives four or five players a board whose outline has exactly one side each.

## Warped quadrilaterals around a centre

### The 96-cell three-player board

- **Construction.** Pritchard, for Dreier-Schach: "96-cell board obtained by surrounding a central point with 6 quadrilateral kites having successive angles of 60, 90, 120, and 90 degrees, and then dividing each kite 4x4 into 16 quadrilaterals. The resulting board is hexagonal in shape with eight quadrilateral cells along each side, and every point apart from the centre is the meeting point of four cells." Green Chess describes the same board as "deforming and joining three normal half-chessboards". (https://www.jsbeasley.co.uk/encyc/333341.pdf, https://greenchess.net/rules.php?v=three-player)
- **Who uses it.** Zubrin's Three-Player Chess (1971, US patent 3,652,091), Dreier-Schach, Yalta (1975), Dekle's Three-Man Chess (1984), Ches3, 3Chess, Green Chess. (Pritchard ch. 37, https://en.wikipedia.org/wiki/Three-man_chess)
- **Outline detail.** Three of the six sides are home sides. The other three are formed by the a-file of one player meeting the h-file of the next, and nobody sits there. (Inference from the construction; consistent with https://github.com/appleinfire/chess3, which says "a4 next to h4, d4 next to e4".)
- **Away from the centre** every piece moves as in orthodox chess. "On each third of the board (4x8 fields) pieces move like in standard chess." (Green Chess)
- **Rook.** Follows the grid lines, which bend at the seams: "The direction of the rook is sometimes bending, and not the physical straight path." Rook lines never pass through the centre point.
- **Pawn.** "A pawn always moves away from its own base, to one of the opponent's base." Which opponent is fixed by the file: on 3Chess, "Red's pawns on A through D head toward white's back row, while those on E through H head toward black's", and "A capture near the center can change which side they reach." Promotion is on either opponent's back rank. (https://3-chess.com/learn/piece/pawn)

### How the centre singularity is handled

Six cells meet at the centre instead of four. Each published game picks a different patch:

| Rule | Used by | Source |
|---|---|---|
| Diagonal forks: a bishop reaching the centre chooses between two continuations of its own colour. Pawn captures across the centre get the same choice. | Green Chess, 3Chess, Yalta | https://greenchess.net/rules.php?v=three-player, https://3-chess.com/learn |
| Diagonal crosses straight and the piece changes cell colour. | Dekle's Three-Man Chess | https://en.wikipedia.org/wiki/Three-man_chess |
| Diagonals may not pass through the centre at all. | Savard's five-sided board; an option in the chess3 implementation | http://www.quadibloc.com/chess/ch0605.htm, https://github.com/appleinfire/chess3 |
| Centre replaced by a triangular island that splits the central files. | Trio-Chess (1979) | Pritchard ch. 37 |
| Centre triangle left unused, with 4x4 corridors joining the half-boards. | Self's Three-Handed Chess (1895), 144 cells | Pritchard ch. 37 |

Other centre effects:

- **King.** On Green Chess the king "cannot move straight to the other, oppositely coloured field" across the centre.
- **Knight.** Near the centre the two ways of stepping an L land on different cells, which "may give more than eight possibilities to the knight" (Green Chess). 3Chess counts ten destinations from each of the six centre cells.
- **Mobility bump.** On 3Chess a bishop reaches up to 17 cells and a queen 31 from the centre.
- **Pawn.** A pawn just short of the centre has three capture targets instead of two (3Chess). Dekle's Three-Man Chess goes further and turns any pawn that reaches its fifth rank into an "arrow pawn" that moves orthogonally and captures diagonally in any direction but "may not reenter its home one-third".
- **Pritchard on Yalta:** "a B moving from a corner square has a choice of three directions when reaching the centre". This conflicts with the two-way choice the hosting sites implement; I could not check Yalta's own booklet.

### Generalising to any player count: Multischach

Udo Sprute's Multischach (1997) is the direct generalisation. Pritchard: "A series of chess games for any number of players from two (orthochess) upwards ... Suppose n players; then the board is a polygon with 2n sides made up from 2n kite-shaped quadrilaterals each divided 4x4 into 16 quadrilaterals. Boards are illustrated up to Siebenerschach (14 sides, 224 cells)." (https://www.jsbeasley.co.uk/encyc/342355.pdf)

Pritchard gives no rules for it beyond the board. The following are inferences from the construction:

- **Cell counts.** 32 per player: 64, 96, 128, 160, 192 for 2 to 6 players. Two players gives the ordinary 8x8 board exactly.
- **Colouring.** Twice the player count of cells meet at the centre, always an even number, so the board can always be chequered in two colours and two bishops still cover it.
- **Centre.** 8 cells meet at the centre for four players, 10 for five, 12 for six. A forking diagonal offers one fewer continuation than there are players: 2, 3, 4, 5 choices for 3 to 6 players.
- **Distortion.** The kite's angle at the centre is 180 degrees divided by the player count: 60, 45, 36, 30 degrees for 3 to 6 players, against 90 degrees for a square. Centre cells get progressively thinner.
- **Outline.** Half the sides of the polygon are home sides. The other half are neutral edges where neighbouring flanks meet.
- **Pawn reach.** Files never pass through the centre. A player's a to d files run into one adjacent neighbour's territory and the e to h files into the other's. With four or more players, a pawn advancing straight can therefore only ever reach its two adjacent neighbours. Reaching anyone else requires a capture across the centre or an added rule.

### The alternative wedge layout and why five is hard

Savard draws a five-sided board with every side a home side, built from five wedges rather than ten. His findings:

- The board "cannot be chequered in the conventional fashion. A single Bishop can visit any square on the board; essentially, by circumnavigating the board, the Bishop can switch colors."
- He bans diagonals through the centre: "bishops cannot move through the center of the board, which would let them choose two paths for continuing a move. This affects the move of the Knight as well as the Bishop".
- With eight cells per side there is no room for five full armies; that needs ten per side, or three extra ranks outside each side as on the four-player cross.
- "Pawns promote on either of the two back rows opposite their own back row; that is, on the two sides of the pentagon most nearly opposite their starting side."
- He seats players so that turns skip a seat.
- On the distortion: "Instead of squeezing 90 degrees into 72 degrees", he tried mixing square and hexagonal pieces to do "less violence to the fabric of space" and found it "very awkward".

(http://www.quadibloc.com/chess/ch0605.htm)

I found no other five-player board with a published rule set. Wikipedia has no five-player chess article. A TikTok clip of a pentagon game with three-shade bishops surfaced in search but carries no rules.

### Older three-player warps

Pritchard lists Coqueret (1837, 91 cells with a central triangle, where "the nature of the board allows [bishops] to change colour in certain circumstances") and Waidder (1837, 126 cells, "a point where 6 irregular quadrilaterals meet"; "Pieces on crossing a boundary line may change direction"). The centre problem is as old as the genre.

## Polar boards

- **3 Man Chess.** Circular board, 24 files by 6 ranks. Each player owns an 8-file arc of the outer ring with an orthodox array. Pawns move inward, pass through the centre and promote when a pawn "proceeds through the center and reaches the first rank again". (https://images1.vat19.com/manuals/3-man-chess.pdf, https://www.3manchess.com/rules)
  - **Centre.** "The center of the board may be passed through, but has no square to be occupied." Pieces crossing it land on the same colour, which the rules concede is a break from normal chequering "necessary to maintain 'round board' integrity".
  - **Rook.** Vertical moves run through the centre; horizontal moves "Rotate about the center on the same row".
  - **Knight.** Defined by path: two then one, or one then two. It may not use the diagonal lines through the centre.
  - **Border patches.** Because neighbours' back ranks touch, the game adds "moats" that no piece may cross until a player is eliminated or empties their first rank, and "creeks" across which young pawns may not capture.
- **Chez and Imperial Chess (Gebhart, 1970).** Four players on 4 rings by 32 sectors; "Pawns promote on either left-hand or right-hand opponent's baseline." Tri-Chez is the three-player version on 24 sectors. (Pritchard ch. 38)
- **Verney's Three-Handed Round Chess (1884).** 4 rings by 24 sectors; pawns move one cell and do not promote. (Pritchard ch. 37)

Inference: a ring-and-sector board scales to any player count by adding eight sectors per player, and its outline is nothing but home sides. Its two-player form is circular chess, not orthodox chess.

## Four players on a cross board

- **Board.** An 8x8 board with an extension on each side, "usually of 8×3 squares (arguably the best arrangement) but sometimes 8×2 or 8×4". Chess.com's board has 160 squares. (https://en.wikipedia.org/wiki/Four-player_chess, https://www.chess.com/terms/4-player-chess)
- **Pieces.** All orthodox, since every cell is a square. Chess.com swaps king and queen on some sides.
- **Pawn.** Straight ahead. In Chess.com free-for-all a pawn promotes "on the player's eighth rank", in the middle of the board, so it never has to reach a particular opponent. In teams it promotes on the 11th rank.
- **Other promotion answers.** The Four-Handed Chess Club promoted on an opponent's back row and reversed a pawn that reached its partner's back row. Scorpion's Imperial Chess: "a P which captures into an extension then moves towards the back rank of that extension". (Wikipedia; Pritchard ch. 38)
- **Free-for-all scoring.** Chess.com scores points for captures and mates and ends the game when three players are out. A checkmated player's pieces turn grey and stay on the board.
- **Feel.** Wikipedia credits Chess.com with giving the game "unprecedented popularity". Advice there is to avoid trades, because trading weakens both traders against the other two.
- **Crossing pawns.** On the cross board, neighbours' pawns advance at right angles to each other. Pritchard singles out Jacobson's Superchess (1989), where players sit at corners, for "An unusual and attractive feature for a four-player game ... that rival pawns meet head-on as in orthochess."
- **Three on a cross.** Marinelli's Triple Chess (1722) put three players on an 8x8 with three 8x3 extensions. Pritchard: "black pawns have a shorter distance to travel but are penalized by having to march between two armies" and "The game is unbalanced".

## One board for 2 to 6 players by removing parts: Duchess

- **Board.** Six 5x4 flaps around a hexagonal hub with "two rings of squares (5-to-a-side, then 3-to-a-side)" and a central hexagonal Vortex. Unused flaps are "either removed or simply ignored". (https://en.wikipedia.org/wiki/Duchess_(chess_variant))
- **Player counts.** The official rules describe two, three and four players: fold two opposite flaps for four, alternate flaps for three. They do not describe five or six. (https://cgi.cse.unsw.edu.au/~blair/duchess/rules.html)
- **Pieces.** Defined topologically rather than by direction. A unit rook move crosses an edge; a unit bishop move touches at a corner; the knight is "a Rook move of length 2 combined with a Rook move of length 1, in either order, that a Rook could not make in one move". The Vortex is "really a hexagon, with three pairs of opposite edges and corners instead of two".
- **Pawn.** Direction is abandoned: "You can move them backwards or sideways if you wish." A pawn moves one step as a rook, captures one step as a bishop, has no double step, and promotes by moving onto the Vortex.

## Triangular cells

- **Dekle's Triangular Chess (1986).** Two players, hexagonal outline, 96 triangles. The rook "moves in a straight line starting through a cell edge" in three directions; the bishop starts through a vertex in three directions and can change cell colour; the queen has six directions. The knight moves two steps as a bishop then one as a rook. An added unicorn covers the rook-rook leap. Each side has 11 pawns. A pawn moves straight forward "whether crossing a cell edge or a vertex" and captures to either cell beside the one directly ahead. A pawn that reaches an edge with no forward step advances by its capture move. (https://en.wikipedia.org/wiki/Triangular_chess_(game))
- **Dekle's Tri-Chess (1986).** Three players, 150 triangles, formed from a hexagon with alternate sides of 7 and 4. Rook and bishop get six directions each. Queens are replaced by chancellor and cardinal. Captured armies change owner and "Pawns of captured armies keep their original direction". (https://en.wikipedia.org/wiki/Tri-chess, Pritchard ch. 37)
- **Noris Schach (1974).** Three players on 106 triangles, 18 men including nine pawns. "The king moves to any adjacent triangle which, away from the board edge, number 12." Pritchard says it "was widely played, particularly in Germany, for several years." (Pritchard ch. 37)
- **Kirkpatrick's Hex Chess (1970).** 2 to 6 players on a hexagon of 150 triangles in two colours. A bishop "changes its cell colour when moving an odd number of triangles". Each player has two queens and seven pawns. Pawns promote "at any board boundary". "A checkmated player may continue to participate but cannot threaten the pieces of the player who checkmated him". (Pritchard ch. 38)
- **Tagiev (patent 2009).** Three players, triangular cells on a hexagon; pawns "can be directed against both opponents" and do not promote. (https://en.wikipedia.org/wiki/Three-player_chess)

Triangle boards need the most piece redefinition of any family, and every one found adds or swaps pieces.

## What players and reviewers say

- **Hex feels right when** bishops come in threes and pawns capture diagonally. Gliński is the most played; McCooey is the purist's fix for its pawn. Two-bishop hex games are criticised for it.
- **Hex feels wrong in** bishops that cannot protect each other, a king with 12 neighbours, and knights that triangulate. These are noted as differences rather than complaints in the sources read.
- **Three-player games** get the harshest verdict. Pritchard: "they are arguably the most unsatisfactory of all multi-player chess games, because the disparity when two gang up against one is greatest." Of Ches3 on the 96 board: "The game attracted a lot of interest from the media, but little from players." A Chess.com blogger describes the same "imbalance that occurs when two players attack one". (https://www.chess.com/blog/Mortal_Michy/chess-for-3-players)
- **Anti-ganging rules** recur: Trichess's non-aggression rule, Tagiev's "Rule of Neutrality", Verney's "Two players cannot combine to mate the third", Chess.com's ban on coordination. (https://en.wikipedia.org/wiki/Three-player_chess, Pritchard, Chess.com)
- **Elimination** is treated as a defect to be worked around: frozen armies, inherited armies, points, or Kirkpatrick's rule letting a mated player keep moving.
- **Four-player cross** is the only multi-player form with a large active player base, on Chess.com.

## Judgement: what extends across 2 to 6 players

### Why one regular cell shape cannot be fair at every count

A board of identical regular cells is a piece of a lattice. Lattices in the plane admit only 2-, 3-, 4- and 6-fold rotation; "A shrinking argument also eliminates 5-fold symmetry." (https://en.wikipedia.org/wiki/Crystallographic_restriction_theorem)

Inference from that theorem:

- Square cells give rotationally identical seats for 2 and 4 players only.
- Hexagonal and triangular cells give them for 2, 3 and 6 only.
- No regular cell shape gives five identical seats. A five-player board must either be unfair, leave a seat empty on a six-sided board, or contain a singular point.

The prior art matches: every hex game for four or five players uses a hexagon with empty places, and the only five-player board with rules (Savard) has a centre singularity.

### Ranking of constructions

| Construction | 2 | 3 | 4 | 5 | 6 | One home side each? | Main cost |
|---|---|---|---|---|---|---|---|
| Hex cells, hexagon outline | fair | fair | empty sides | empty side | fair | only at 6, or at 3 with a trimmed outline | third bishop; unfair at 4 and 5 |
| Kites around a centre (Multischach) | orthodox chess | fair | fair | fair | fair | half the sides are neutral flanks | centre worsens with count; straight pawns reach only neighbours |
| Wedges with every side a home (Savard) | fair | fair | fair | fair | fair | yes | no room for full armies at 8 per side; odd counts cannot be chequered |
| Polar rings and sectors | circular chess | fair | fair | fair | fair | yes | moats and creeks; void centre; not orthodox at 2 |
| Square cross | orthodox | unbalanced | fair | no | no | yes at 4 | does not generalise |
| Hub and flaps (Duchess) | yes | yes | yes | undocumented | undocumented | yes | hub is a singular region; pawn direction dropped |
| Triangle cells | fair | fair | empty sides | empty side | fair | as hex | most piece redefinition |

Fair means the seats are equivalent under rotation of the board. The five-player and six-player entries for kites, wedges and polar boards are inferences; only Multischach's boards up to seven players and Savard's pentagon are documented, and neither has reported play.

### Reading for Fourchette's two candidates

**Approach (a), one cell shape.** Hexagons are the only credible choice. They are clean at 2, 3 and 6. At 4 and 5 the outline must be cut asymmetrically or seats left empty, and no prior game solves that. The rotated orientation, with ranks parallel to the home side, gives each pawn two forward directions. Inference: on a six-sided board that lets a pawn steer among the three far sides and never the two adjacent ones, with no backward move, which fits the "steerable but never back" requirement naturally.

**Approach (b), a warped-square construction per count.** The kite construction is the proven one: the three-player board is the most reimplemented multi-player geometry found, and it keeps eight pawns, two bishops and orthodox moves. It needs decisions the prior art has not settled beyond three players: the diagonal rule at the centre, the knight's path rule, and how a pawn reaches a non-adjacent opponent.

### Known pitfalls, each with its precedent

1. **Bishop coverage.** Hex cells need three bishops (Gliński, McCooey, Baxter, Echexs), or none (Wellisch), or a third earned in play (Shaolin Sovereign). Two-bishop hex games are marked down. Wedge boards with an odd number of wedges cannot be chequered, and a bishop there changes colour (Savard, Coqueret).
2. **Centre singularity.** Diagonals fork, change colour, or are blocked; nobody agrees. Knights gain moves and need a path-based definition (3 Man Chess, Duchess, Green Chess). Kings need an exception. Mobility spikes at the centre.
3. **Pawn direction.** With three or more players "forward" is ambiguous. Precedents: the file fixes the target (96 board); two forward directions (Wellisch, Baxter, De Vasa); promotion at a fixed distance (Chess.com free-for-all); promotion at the centre (Chexx, Duchess); promotion on the two most nearly opposite sides (Savard); or direction dropped (Duchess, Megachess). Chexx had to mark each pawn's direction physically.
4. **Pawn direction after capture or takeover.** Games that transfer armies have to state that pawns keep their original direction (Wellisch, Tri-Chess, Hexanova). Scorpion's Imperial Chess redirects a pawn that captures into another wing.
5. **Pawns that run out of board.** On hex and triangle boards an edge pawn can lose its forward cell; Dekle lets it advance by its capture move, Savard lets it move by its capture step on the second-last rank.
6. **Pawn capture on hexes.** Rook-direction capture (Gliński) versus bishop-direction capture (McCooey, Shafran, Baxter) is the main rules split in hex chess. Two forward directions need a blocking rule (Brusky).
7. **Crossing rather than opposing pawns.** On the cross board, neighbours' pawns meet at right angles instead of head-on.
8. **Touching back ranks.** When every side is a home side, neighbours' rooks are adjacent from move one. 3 Man Chess needed moats and creeks to stop first-move raids.
9. **Army width.** An all-home-sides polygon of eight cells per side has shared corners and no room for eight-wide armies (Savard).
10. **Distortion.** More players around one point means thinner centre cells; Savard judged 72 degrees already awkward.
11. **Size and the long march.** Six-player hex boards run to 169, 217 or 271 cells, and "the pawn's long march to queen" is a stated complaint.
12. **Ganging up and elimination.** Not geometry, but every source raises it, and three players is the worst case.

## Could not verify

- The chessvariants.com rule pages for Gliński, McCooey, Shafran, Chexs, Echexs, Zubrin's Three-Player Chess, 3 Man Chess and Solar Chess. Details for Chexs and Echexs beyond Wikipedia's cell counts come from search summaries only.
- Shafran's bishop and pawn counts. Neither Wikipedia nor Green Chess states them in text.
- The *Abstract Games* issue 8 letter preferring McCooey to Gliński.
- Solar Chess, reported in search results as a 2 to 6 player game on a hexagon of 72 kite-shaped cells with three-colour tiling. If accurate it is a close relative of approach (b) and worth reading once the site is reachable. (https://www.chessvariants.com/rules/solar-chess)
- Multischach's actual rules. Pritchard gives only the board construction.
- Yalta's centre rule. Pritchard says three directions; hosting sites of the same board implement two.
- Any played five-player variant. Savard's board is a design sketch with no reported play.
- Duchess with five or six players. Wikipedia says 2 to 6; the official rules page describes only two, three and four.

## Source list

- Pritchard, *The Classified Encyclopedia of Chess Variants* (2007), ch. 37 "Games for three": https://www.jsbeasley.co.uk/encyc/333341.pdf
- Pritchard, ch. 38 "Games for four or more": https://www.jsbeasley.co.uk/encyc/342355.pdf
- Wikipedia, Hexagonal chess: https://en.wikipedia.org/wiki/Hexagonal_chess
- Wikipedia, Three-player chess: https://en.wikipedia.org/wiki/Three-player_chess
- Wikipedia, Three-man chess: https://en.wikipedia.org/wiki/Three-man_chess
- Wikipedia, Four-player chess: https://en.wikipedia.org/wiki/Four-player_chess
- Wikipedia, Triangular chess (game): https://en.wikipedia.org/wiki/Triangular_chess_(game)
- Wikipedia, Tri-chess: https://en.wikipedia.org/wiki/Tri-chess
- Wikipedia, Duchess: https://en.wikipedia.org/wiki/Duchess_(chess_variant)
- Wikipedia, Crystallographic restriction theorem: https://en.wikipedia.org/wiki/Crystallographic_restriction_theorem
- Green Chess, hexagonal boards: https://greenchess.net/rules.php?type=hex-board
- Green Chess, Gliński: https://greenchess.net/rules.php?v=glinski
- Green Chess, McCooey: https://greenchess.net/rules.php?v=mccooey
- Green Chess, Shafran: https://greenchess.net/rules.php?v=shafran
- Green Chess, three-player: https://greenchess.net/rules.php?v=three-player
- Green Chess, four-player: https://greenchess.net/rules.php?type=four-player
- 3Chess, learn pages: https://3-chess.com/learn, https://3-chess.com/learn/piece/pawn, https://3-chess.com/learn/piece/knight
- chess3 implementation README: https://github.com/appleinfire/chess3
- Zubrin, US patent 3,652,091: https://patents.google.com/patent/US3652091
- 3 Man Chess official rules: https://images1.vat19.com/manuals/3-man-chess.pdf and https://www.3manchess.com/rules
- Chess.com, 4 Player Chess: https://www.chess.com/terms/4-player-chess
- Duchess official rules: https://cgi.cse.unsw.edu.au/~blair/duchess/rules.html
- Savard, Five-Player Chess: http://www.quadibloc.com/chess/ch0605.htm
- Savard, Hexagonal Chess II: http://www.quadibloc.com/chess/ch0402.htm
- Chess.com blog, chess for 3 players: https://www.chess.com/blog/Mortal_Michy/chess-for-3-players
