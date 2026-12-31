# How existing multiplayer chess handles check, mate and elimination

Research for issue #3. Sources read on 2026-12-31. Each claim cites the page it came from; a source list with trust notes is at the end. Section 9 lists what could not be verified.

## Answer in brief

There is no consensus rule set. Established free-for-all variants split along four independent choices:

| Choice | Options seen in the wild |
| --- | --- |
| How a player dies | Checkmate, evaluated immediately / checkmate, evaluated only on the victim's turn / king capture with no check rule at all / a hybrid (mate on turn, plus king capture when the victim never got a turn to answer) |
| What happens to the dead army | Stays as inert blockers (most common) / removed from the board / taken over by the mater |
| How the winner is decided | Last survivor / points (survival is not required to win) / first mate ends the game |
| What stops ganging up | Nothing (accepted as the game) / a ban on chat coordination only / a rule mechanic (neutrality, home immunity, "third player also loses") |

The largest live player base (chess.com 4 Player Chess) uses: check and mate exist, dead armies stay as grey blockers worth nothing, winner by points, and only chat collusion is banned.

## 1. Check from several opponents, and whether you must answer it

- **Definition used by sequential-turn rule sets.** Green Chess defines check by any opponent who could capture the king, and additionally forbids a move that leaves your king capturable by the player moving next: "A player is in check when there is another player who, if were to play next, could capture the first player's king." (This is its teams game; [greenchess.net](https://greenchess.net/rules.php?type=four-player).)
- **chess.com FFA keeps standard check.** You must answer check, from whoever it comes. The practical consequence players are warned about: "while your king is in check, the other two players can capture your pieces without penalty because you have to respond to the check" (paraphrase of [Wikibooks, Strategy](https://en.wikibooks.org/wiki/Four-Player_Chess/Strategy)), and chess.com's own article quotes its CCO: "The most dangerous player on the board is the one to your left", because after that player's check the others get tempo moves before you can reply ([chess.com article](https://www.chess.com/article/view/four-player-chess-how-to-play-and-win)).
- **Checking several kings at once is rewarded, not just allowed.** chess.com FFA pays +1 (queen) or +5 (other piece) for checking two kings at once and +5 / +20 for three ([chess.com support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)).
- **The "discovered by someone else" check.** With three or more players, A can move a piece away and thereby expose C's king to B, with B moving before C. 3 Man Chess addresses exactly this: it is the only case in which a king may actually be captured, because the victim "can not answer (because it isn't that King's turn yet)" ([3 Man Chess official rules, rule 7 and example 1](https://images1.vat19.com/manuals/3-man-chess.pdf)).
- **Rule sets with no obligation to answer check.**
  - chess.com's "Capture the King" option: "the only way to checkmate a player is to capture his king"; "Kings must not respond to checks, they are not restricted in any way"; "no pieces are ever pinned"; checks are still highlighted ([4PC variant: Capture the King](https://www.chess.com/clubs/forum/view/4pc-variant-capture-the-king)).
  - Zubrin's three-player chess (US patent 3,652,091): the king "must actually be captured", and a player may deliberately leave a king en prise, which the patent says "may be tactically advantageous as a means of assuring that an ally performs in a promised manner" ([patent](https://patents.google.com/patent/US3652091)).
  - Chaturaji (historic four-player game): "There is no check or checkmate"; the king is captured like any piece ([Wikipedia: Chaturaji](https://en.wikipedia.org/wiki/Chaturaji)).

## 2. When checkmate and stalemate are evaluated

This is the sharpest disagreement between rule sets.

- **On the victim's turn (the common rule wherever someone can intervene).**
  - chess.com Teams: "Checkmate occurs only when the checkmated player's turn is reached" ([chess.com support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)).
  - Green Chess: "It is important that checkmate is only realized when the checkmated player is to move" ([greenchess.net](https://greenchess.net/rules.php?type=four-player)).
  - 3 Man Chess (free-for-all): "A team's CHECKMATE status is not finalized until it is their turn, unless their King is captured." Once final it is irreversible: "Checkmate is not reversible, even if an otherwise legal move presents itself later in the game" ([official rules](https://images1.vat19.com/manuals/3-man-chess.pdf)).
  - US patent 5,513,849 (four-player, first mate wins): "The game ends when any one of the four players is in checkmate when it is his/her turn to move, but not until then" ([patent](https://patents.google.com/patent/US5513849A/en)).
- **Immediately.**
  - chess.com FFA, according to Wikipedia: "A player is checkmated immediately; in other words, they don't have to wait for their opponents to move to be checkmated" ([Wikipedia: Four-player chess](https://en.wikipedia.org/wiki/Four-player_chess)). That sentence carries no citation, and chess.com's two official rules pages state the on-turn rule only under Teams and are silent for FFA. See section 9.
  - A chess.com club correspondence rule set written to mirror FFA spells the same thing out: "Checkmate can happen after any players move", "even if it is not that players move", and "The player who made the move resulting in checkmate gets 20 points (even if the check is delivered by another player)" ([FFA Bulldog game rules](https://www.chess.com/clubs/forum/view/4-player-ffa-bulldog-chess-game)).
- **Stalemate is evaluated on the victim's turn everywhere it is stated.** Bulldog rules: "Stalemate can only happen when the stalemated players turn is reached." 3 Man Chess treats "could not make a legal move" on your turn as elimination while three players remain and as a draw with two.
- **A soft version.** One commercial three-player rule sheet lets a mated player sit out and come back: "They may resume play if the third player removes the threat to their king" ([YM Imports](https://www.ymimports.com/pages/how-to-play-three-player-chess); retailer rules, lower trust).

Consequences reported for each choice:

- On-turn evaluation creates rescues and "stolen" mates. The 5,513,849 patent builds on it: another player can "steal" a checkmate by checking the mated king from another angle before the victim's turn, and mating the player to your left is safe because "the normal clockwise rotation does not give either of the other players an opportunity" to interfere.
- Immediate evaluation credits whoever made the completing move, even when that move gave no check itself (Bulldog rules; a chess.com forum user states the same for live FFA: "when you play a move that results in an opponent being checkmated, that checkmate belongs to you", [forum](https://www.chess.com/forum/view/livechess/you-can-win-4-player-chess-by-resigning?page=2)).

## 3. What happens to an eliminated player's pieces

| Rule set | Mated / stalemated | Resigned / timed out |
| --- | --- | --- |
| chess.com FFA | Pieces "become inactive and are grayed out. Capturing those pieces does not provide any points." They remain as blockers and can be captured. ([terms page](https://www.chess.com/terms/4-player-chess)) | Army goes grey, but the king "remains 'live' and moves randomly until checkmated or stalemated", still worth 20 ("Dead King Walking", standard since 21 May 2019). ([support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc), [date](https://www.chess.com/blog/Kesarling_UT/playing-chess-variants)) |
| chess.com "Takeover" option | "Pieces of players you checkmate join your army (except pawns)" ([variant list copy](https://www.chess.com/blog/Kesarling_UT/playing-chess-variants)) | not stated |
| 3 Man Chess | "ALL remaining pieces remain on the board dormant"; a corpse's square "may be captured by another team's piece" ([rules](https://images1.vat19.com/manuals/3-man-chess.pdf)) | not stated |
| Zubrin three-player | Pieces "remain on the board but are not moved at any time", capturable; patent variant: capturer "gains control of the remaining pieces" ([patent](https://patents.google.com/patent/US3652091)) | n/a |
| Megachess (three-player) | Survivors control the first-mated army under one of three options ([Wikipedia: Three-player chess](https://en.wikipedia.org/wiki/Three-player_chess)) | n/a |
| Fortress chess (Russian four-handed, teams) | "Once an opponent is checkmated, all of their pieces are removed from the chessboard" ([Wikipedia: Fortress chess](https://en.wikipedia.org/wiki/Fortress_chess), citing Markov 2015) | n/a |
| Four-Handed Chess Club 1893 (teams) | "His pieces merely occupy and block up the squares upon which they stand"; they cannot be captured, and the partner can release the mate ([Wikipedia: Four-player chess](https://en.wikipedia.org/wiki/Four-player_chess)) | n/a |

Removal is the minority choice. Only Fortress chess removes the army outright; every free-for-all rule set found leaves the pieces as blockers or hands them to the mater. Wikipedia's strategy note on takeover rules: letting another player mate the third "can be fatal" because the remaining opponent gains the third player's pieces.

## 4. Credit, points and how the winner is decided

- **Points, not survival (chess.com FFA).** +20 for a checkmate; +20 to yourself for being stalemated; +10 to each remaining player for draws by repetition, insufficient material or the 50-move rule; captures 1/3/5/5/9, promoted queens worth 1; "Kings +20, Spare kings +3". "The game ends when three players are eliminated", and the highest score wins, who may not be the survivor. With two left and a lead of more than 20, the leader may end the game. ([support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc), [terms](https://www.chess.com/terms/4-player-chess), [Wikibooks](https://en.wikibooks.org/wiki/Four-Player_Chess/How_to_play%3F))
- **Why chess.com chose points.** Last-man-standing "seemed to often reward the most cautious players rather than the most ambitious", so they chose "a points-based approach, which would balance aggressive play and also reward going after the other kings" ([chess.com article](https://www.chess.com/article/view/four-player-chess-how-to-play-and-win)).
- **Mate-only points.** chess.com "Play-4-Mate" option: "No points for pieces. 1st checkmate = 60points, 2nd 30, 3rd 15" ([variant list copy](https://www.chess.com/blog/Kesarling_UT/playing-chess-variants)).
- **Last survivor.** 3 Man Chess ("continued between the other two players until only one remains"), Zubrin, Megachess.
- **First mate ends the game.** Dekle's Three-Man Chess: "The first player to give checkmate wins." Some rule sets add that the third player also loses, or gets a half point, for failing to prevent it ([Wikipedia: Three-player chess](https://en.wikipedia.org/wiki/Three-player_chess); YM Imports variation 1).
- **Credit when several players contribute.** Three rules exist: the player whose move completed the mate (chess.com-style); "the last player to put the checkmated king in check" before the victim's turn (patent 5,513,849); the player who physically captures the king (king-capture rule sets).
- **Historic precedent for points.** Chaturaji scores captures (pawn 1, boat 2, horse 3, elephant 4, king 5) ([Wikipedia: Chaturaji](https://en.wikipedia.org/wiki/Chaturaji)).

## 5. Can kings be captured outright?

- **Never, in strict check-and-mate rule sets** (Green Chess forbids exposing your king to the next mover).
- **Only in the unanswerable case** (3 Man Chess, section 1).
- **Always, with no check rule** (chess.com Capture the King, Zubrin, Chaturaji). Wikipedia notes this is also the usual simplification for over-the-board free-for-all play: "capture the king, like any other piece".
- **Residual kings.** In chess.com FFA a resigned or timed-out player's random-moving king can be mated for 20, and the points list prices "Kings +20, Spare kings +3" ([support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)). The "spare kings" entry shows the platform already prices non-royal extra kings as ordinary cheap pieces in custom positions; the page does not explain the mechanics.

## 6. Known problems

- **Ganging up ("petty diplomacy").** Wikipedia's three-player article: the imbalance of two against one is "usually too great for the defending player to withstand". Rule-level countermeasures found:
  - First mate wins, third player also loses, which gives the bystander a reason to defend the victim.
  - Tagiev's "Rule of Neutrality": you may capture an enemy piece only if the third player did not capture a piece of that enemy on the previous move (or that enemy just captured yours).
  - Trichess "non-aggression": a player "in inferiority is immune from capture in his home portion by a numerically superior opponent", unless the capture gives check.
  - 3 Man Chess moats: no capture or check across a border early in the game.
  (All from [Wikipedia: Three-player chess](https://en.wikipedia.org/wiki/Three-player_chess) and the [3 Man Chess rules](https://images1.vat19.com/manuals/3-man-chess.pdf).)
- **Opposite-seat alliances in four-player FFA.** On chess.com, strong players cooperate with the player seated opposite to mate a side player first. Reported reasons: opposites "cant attack each other immediatly", and the rating scheme means "one of the players must be eleminated to avoid losing the maximum lose of the rating points" ([forum thread](https://www.chess.com/forum/view/general/why-high-rank-4-player-play-ffa-like-teaming)). The platform bans only chat coordination: players "cannot coordinate moves or attacks using chat during FFA games" ([support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)). Silent on-board cooperation is not prohibited by the rules pages.
- **Combined attacks mating a third player.** Explicitly contemplated by 3 Man Chess ("Your two opponents can team up to checkmate you", [3manchess.com](http://www.3manchess.com/)) and by the credit rules in section 4. No rule set found forbids a mate built from two players' pieces.
- **Trading is punished.** In three-player play "trades favor the third player", and a piece attacked by both opponents can produce deadlock because neither wants to capture and be recaptured ([Wikipedia: Three-player chess](https://en.wikipedia.org/wiki/Three-player_chess)).
- **Turn-order effects.** The player immediately before you in turn order is the dangerous one (section 1). Under on-turn mate evaluation, mating the next player in order cannot be interfered with, while mating a player further round can be stolen or rescued (patent 5,513,849).
- **Kingmaking and placement incentives.** The three-player stage is described as the unpredictable part: "you never know who will attack who" (same forum thread). chess.com offers a second rating scheme, "Solo", with identical play but winner-takes-all rating ([support](https://support.chess.com/en/articles/8614233-4-player-chess-4pc)); forum users argue about which payout discourages two players ganging up on the third. See section 9 for the limits of that evidence.
- **Points versus survival oddities.** Under points scoring a player can win after resigning or being eliminated, which early users called "bad design" ("If you resign u should lose the game"), while others defended it: "chess.com clearly designed 4-player to reward aggressive play, not just being the last man standing". The same thread notes "you can blunder by checkmating" when the mate hands the points race to someone else ([forum](https://www.chess.com/forum/view/livechess/you-can-win-4-player-chess-by-resigning)).

## 7. What players report as fun or frustrating

Evidence here is forum posts and designer statements, not surveys.

- Frustrating: being the side player targeted by an opposite-seat pair ("everyone start play teaming and attack the unlucky guys"; "By other players teaming up it's killing the game") ([thread 1](https://www.chess.com/forum/view/general/why-high-rank-4-player-play-ffa-like-teaming), [thread 2](https://www.chess.com/forum/view/general/question-about-war-for-throne-ffa-etiquette-rules)).
- Frustrating: unclear etiquette. A player who followed a guide's advice to support their opposite was "threatened to be reported for teaming up" (thread 2).
- Frustrating: winning by resigning, and passive play being rewarded ("It isn't fair if one player does lots of damage and the other player is trying not to be noticed") ([forum](https://www.chess.com/forum/view/livechess/you-can-win-4-player-chess-by-resigning?page=2)).
- Reported as the design goal that works: points for aggression rather than pure survival (chess.com article, section 4).
- Seen as part of the game by some: "ffa is basically teams for the 4pc stage" (thread 1).

## 8. Variants with several kings or royal pieces per player

- **Spartan chess (two kings on one side).** "The Spartans have two kings." "One can be captured normally, but when the second is mated, the Spartans lose." Simultaneous attack on both is "a form of check called duple-check", and the other side also wins if both kings are attacked so that "neither king can be removed from attack on the next move". A Spartan pawn may promote to king "only if there is only one remaining king in play" ([PyChess rules page](https://www.pychess.org/variants/spartan)). So with two kings, an attack on one creates no obligation, but an attack on both must be answered by saving at least one.
- **Fairy-Stockfish's general model.** Two engine options encode the two possible policies ([variants.ini](https://raw.githubusercontent.com/fairy-stockfish/Fairy-Stockfish/master/src/variants.ini)):
  - `extinctionPseudoRoyal`: "treat the last extinction piece like a royal piece". Extra kings are ordinary capturable pieces; only the last one is subject to check and mate.
  - `dupleCheck`: "when all pseudo-royal pieces are attacked, it counts as a check". This adds the Spartan obligation on top.
  A search result reports that the engine's Spartan definition enables both; that code was not read directly (section 9).
- **Extinction chess.** Kings are not royal at all; a pawn may promote to king; you lose when any one piece type is wiped out. There is no check, and castling through or out of "check" is allowed ([Wikipedia: Extinction chess](https://en.wikipedia.org/wiki/Extinction_chess)).
- **chess.com "spare kings"** are worth 3 points when captured against 20 for a king (section 5).

The planned Fourchette rule (spare kings capturable, only the last king can be in check or mated) matches `extinctionPseudoRoyal` without `dupleCheck`. The open edge case that Spartan chess answers and the planned rule does not: a fork that attacks both of a player's last two kings. Without a duple-check rule the player may lose one king and then face an immediate check or mate on the other with no chance to have prevented it.

## 9. Not verified

- **chess.com FFA mate timing.** "Immediate in FFA" rests on an uncited Wikipedia sentence, a club rule set that mirrors FFA, and a user's description of credit. Neither official chess.com page states FFA timing; both state on-turn evaluation only under Teams. One search summary claimed the opposite (that FFA waits for the victim's turn) without a traceable source. Treat as probable, not confirmed. It can be settled by playing a game or reading the in-client "?" rules.
- **N-Check in FFA.** The rule post says only that "In teams games, a player with 0 lives left will only get checkmated on his turn", which implies FFA elimination is immediate but does not say so ([N-Check](https://www.chess.com/clubs/forum/view/4pc-variant-n-check)).
- **Stalemate points for a resigned king** differ between chess.com pages (flat +10 each on the terms page, "shared" on the support page).
- **chessvariants.com pages** (Spartan chess by its inventor, 3 Man Chess, Chaturaji) returned HTTP 403 and were not read. Spartan rules are cited from PyChess, which hosts the variant.
- **Fairy-Stockfish `variant.cpp` and `position.cpp`** were not read directly; only `variants.ini` was.
- **Exeter Chess Club three-player rules PDF** is image-only and could not be read.
- **The "Questionable scoring system" club thread** on payout schemes returned 404; its content is known only from a search summary and is not relied on above.
- **Chaturaji:** the Wikipedia article does not say what happens to the army of a player whose king is captured.
- **Wikipedia-only items** (Tagiev, Trichess, Megachess, Dekle, Fortress chess, the 1893 club rules) were not traced to the underlying books and patents.
- No rule set was found that removes a mated player's pieces in a free-for-all game, which is what Fourchette plans. Absence of evidence only: the search was not exhaustive.

## Sources

Official or first-party rules:

- chess.com support, "4 Player Chess (4PC)": https://support.chess.com/en/articles/8614233-4-player-chess-4pc
- chess.com terms, "4 Player Chess": https://www.chess.com/terms/4-player-chess
- chess.com article, "4 Player Chess: How To Play And Win": https://www.chess.com/article/view/four-player-chess-how-to-play-and-win
- chess.com 4PC club rule posts (by the 4PC developer account): https://www.chess.com/clubs/forum/view/4pc-variant-capture-the-king and https://www.chess.com/clubs/forum/view/4pc-variant-n-check
- Green Chess four-player rules: https://greenchess.net/rules.php?type=four-player
- 3 Man Chess official rules (PDF) and site: https://images1.vat19.com/manuals/3-man-chess.pdf and http://www.3manchess.com/
- US patent 3,652,091 (Zubrin, three-player chess): https://patents.google.com/patent/US3652091
- US patent 5,513,849 (four-player chess): https://patents.google.com/patent/US5513849A/en
- PyChess, Spartan chess: https://www.pychess.org/variants/spartan
- Fairy-Stockfish `variants.ini`: https://raw.githubusercontent.com/fairy-stockfish/Fairy-Stockfish/master/src/variants.ini

Secondary:

- Wikipedia: https://en.wikipedia.org/wiki/Four-player_chess , https://en.wikipedia.org/wiki/Three-player_chess , https://en.wikipedia.org/wiki/Chaturaji , https://en.wikipedia.org/wiki/Fortress_chess , https://en.wikipedia.org/wiki/Extinction_chess
- Wikibooks, Four-Player Chess: https://en.wikibooks.org/wiki/Four-Player_Chess/How_to_play%3F , https://en.wikibooks.org/wiki/Four-Player_Chess/Strategy , https://en.wikibooks.org/wiki/Four-Player_Chess/Variants
- chess.com user blog reproducing the 4PC variant list: https://www.chess.com/blog/Kesarling_UT/playing-chess-variants
- YM Imports three-player rules (retailer): https://www.ymimports.com/pages/how-to-play-three-player-chess

Player reports (anecdotal):

- https://www.chess.com/forum/view/general/why-high-rank-4-player-play-ffa-like-teaming
- https://www.chess.com/forum/view/general/question-about-war-for-throne-ffa-etiquette-rules
- https://www.chess.com/forum/view/livechess/you-can-win-4-player-chess-by-resigning
- https://www.chess.com/clubs/forum/view/4-player-ffa-bulldog-chess-game
