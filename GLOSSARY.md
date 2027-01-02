# Fourchette

A chess-derived party game for 2–6 players in a free-for-all, where each player drafts their own pieces and the board has one home side per player.

## Language

### Board

**Cell**:
A single space on the board that holds at most one **Piece**. Its shape depends on the board geometry and is not assumed to be square.
_Avoid_: Square, tile, space

**Home Side**:
The edge of the board that belongs to one **Player**, where their **Force** starts. A board has exactly as many home sides as players.
_Avoid_: Base, back rank, colour side

**Back Row**:
The outermost row of **Cells** on a **Home Side**. Pawns promote on the back row of their **Target**.
_Avoid_: Back rank, last rank, baseline

**Barrier**:
An obstacle occupying a **Cell** that belongs to no **Player**. It blocks movement like a piece and can be taken like one, which opens the cell for the rest of the game.
_Avoid_: Wall, obstacle, blocked square

**Hill**:
The central region of the board that certain **Modes** score.
_Avoid_: Centre, middle

**Region**:
One of the equal areas the board is divided into in the Territories **Mode**. A region is owned by the last **Player** to be the only one with a piece in it.
_Avoid_: Territory, zone, sector

**Touch**:
Moving a piece onto a **Hill** cell from outside the hill. The most recent touch breaks a tie in King of the Hill.
_Avoid_: Visit, entry, tag

### Draft

**Draft**:
The step before play in which every **Player** privately spends their **Budget** on pieces, with all **Forces** revealed together. Modelled on the pre-battle unit trading of real-time tactics games such as Myth: The Fallen Lords.
_Avoid_: Pick phase, shop, army building

**Budget**:
The number of points each **Player** may spend in the **Draft**. It is the same for every player in a game.
_Avoid_: Points pool, allowance

**Force**:
The set of pieces a **Player** bought in the **Draft**.
_Avoid_: Army, team, roster, set

**Force Cap**:
The most pieces a **Force** may hold: one for each **Cell** of a **Home Side**.
_Avoid_: Army limit, unit cap, slots

**Ready**:
A **Player**'s signal that their **Force**, or later their **Deployment**, is final. A player may un-Ready and edit until the last player readies; then everything is revealed together.
_Avoid_: Done, locked in, confirmed

**Deployment**:
The step after the **Draft** in which every **Player** secretly places each piece of their **Force** on a **Cell** of their **Home Side**, with all arrangements revealed together.
_Avoid_: Setup, placement phase, arrangement

### Play

**Player**:
One participant controlling one **Force** from one **Home Side**. Every player is against every other.
_Avoid_: Team, side, colour

**Mode**:
The rule that decides how a game is won and when it ends.
_Avoid_: Variant, game type, win condition

**Round**:
One pass around the table in which every surviving **Player** takes one turn. Game length is measured in rounds.
_Avoid_: Turn (for the whole pass), cycle

**Eliminated**:
Out of the game and taking no more turns. An eliminated **Player** keeps their score and can still win a scoring **Mode**.
_Avoid_: Dead, knocked out, defeated

**Stalemate**:
The situation where a **Player** has pieces but no legal move on their turn and is not in check. It ends the game at once with no winner, in every **Mode**.
_Avoid_: Deadlock, stuck

**Sudden Death**:
Extra **Rounds** played one at a time after a tie for first, ending with the first round in which one player leads alone.
_Avoid_: Overtime, tiebreak

**Clock**:
The lobby's limit on thinking time: either a bank of time per **Player** for the whole game or a fixed time per turn.
_Avoid_: Timer, time control

**Setup Timer**:
The lobby's limit on the **Draft** and, separately, on the **Deployment**. When it runs out the game finishes the step for whoever is not **Ready**.
_Avoid_: Draft clock, countdown

**Target**:
The one other **Player**'s **Home Side** a pawn is travelling to, where it promotes. A pawn's target never changes, and only its owner knows it.
_Avoid_: Destination, goal, objective

**Lane**:
The fixed path a pawn follows from the **Cell** it stands on to its **Target**. A capture moves a pawn onto a neighbouring lane to the same target.
_Avoid_: Arc, track, file, route

**Steering**:
A **Player**'s one-time choice of **Target** for a pawn, made the first time that pawn moves and never changed afterwards.
_Avoid_: Aiming, turning

**Facing**:
The direction a pawn currently points along its **Lane**, visible to every **Player**. It decides which cells the pawn attacks.
_Avoid_: Heading, orientation

**Last King**:
A **Player**'s only remaining king. In Classic Chess it is the only king that can be in check or mated; losing it eliminates the player.

**Spare King**:
Any king belonging to a **Player** who has more than one. It can be captured like any other piece.
_Avoid_: Extra king, second king
