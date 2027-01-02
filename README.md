# Fourchette

A chess-derived party game for 2 to 6 players, every player against every other. Each player
uses their own phone or laptop, connected to a server the host runs. The rules are in the
[spec](https://github.com/danielbank/fourchette/issues/24); the vocabulary is in `GLOSSARY.md`.

## Running it

```sh
npm install
npm start        # builds the client and serves the game on http://localhost:3000
```

The lobby shows the address and a QR code for other devices on the same network.

The game is King of the Hill over 25 rounds unless the host's shell says otherwise (the lobby
cannot choose yet):

```sh
MODE=lastManOnTheHill ROUNDS=10 npm start   # MODE: kingOfTheHill, lastManOnTheHill, territories,
                                            #       reverseCaptureTheFlag, classicChess, bodyCount
CLOCK=blitz SETUP_TIMER=2 npm start         # CLOCK: none, bullet, blitz, rapid, fixed15, fixed30,
                                            #        fixed60; SETUP_TIMER: minutes, or off
```

## Developing

```sh
npm run dev        # server on :3000 plus Vite on :5173 with hot reload; open :5173
npm test           # vitest
npm run typecheck
npm run lint       # prettier and react-doctor
npm run simulate   # random bots play every Mode at every player count; see below
```

To play several Players from one browser, open extra tabs with `?seat=2`, `?seat=3` and so on:
each gets its own seat.

## Layout

- `src/rules`: the pure rules engine. State and an action in, the next state out. No I/O.
- `src/server`: the one table, over Express and socket.io. It is authoritative and sends each
  device a view without other Players' hidden information.
- `src/client`: the React client.

## Simulating games

```sh
npm run simulate                                   # 20 games per Mode and player count
npm run simulate -- --games 50 --seed 7            # more games, from another seed
npm run simulate -- --mode classicChess --mode bodyCount
```

Random bots draft, deploy and move through whole games with no server or browser. After every
action the harness checks that no piece is on a missing cell, no two pieces share a cell, no
score has gone down, play never comes to a Player who is out, and no view holds another
Player's hidden information. It prints how each Mode's games ended, with the share that were a
Stalemate, and exits with an error if a game crashed, did not end or broke one of those. A
problem is listed with its Mode, player count and seed, which replay the same game.
