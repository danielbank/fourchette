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
```

To play several Players from one browser, open extra tabs with `?seat=2`, `?seat=3` and so on:
each gets its own seat.

## Layout

- `src/rules`: the pure rules engine. State and an action in, the next state out. No I/O.
- `src/server`: the one table, over Express and socket.io. It is authoritative and sends each
  device a view without other Players' hidden information.
- `src/client`: the React client.
