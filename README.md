# Golazo Arena — five-a-side soccer under the lights

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/firmansyahgavine/golazo-arena/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/firmansyahgavine/golazo-arena/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original five-a-side soccer game that plays offline in a
desktop browser from its own static files. You manage **Azure FC** against
**Crimson Utd** in one three-minute match: striped pitch, two netted goals,
a scoreboard with a running clock, and a crowd that bounces when the ball
crosses the line.

## The match

- **A full game, not a demo**: kick-off, open play, throw-ins, corners,
  goal kicks, goals with a celebration and confetti, and a full-time
  screen with the score and shot counts. The match always ends.
- **Football that behaves**: passes travel and lead their man, shots rise
  off the boot (watch the ball's shadow), keepers track the ball and dive
  onto its line, posts ping, and a driven ball can be too hot to trap.
- **Two real brains**: your teammates stretch the pitch and offer lanes;
  the other side presses the carrier, screens its goal and keeps its
  shape. Keepers rush a loose ball in their box and punt upfield.
- **A stadium around it**: mowing stripes, a dotted crowd in home and away
  sections that does a slow wave and erupts on a goal, and sound
  synthesised live with WebAudio — whistle, boot thump, post ping and the
  crowd roar. No audio files, no network, ever.

## Controls

| Input | Action |
| --- | --- |
| W A S D / Arrow keys | Move your player |
| Shift (hold) | Sprint |
| X / K | Pass to the best-placed team-mate |
| Space (hold, then release) | Charge and shoot — aim with your run direction |
| Q / Tab | Switch to the player nearest the ball |
| Mouse (hold) | Run toward the pointer |
| P / Esc | Pause |
| Enter / Click | Kick off |
| R | Play again at full time |

Your player wears the gold ring. Control switches to the ball carrier
automatically when Azure win it.

## Run it

```sh
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server — `game/index.html` is the
whole game (ES modules under `game/src/`, zero dependencies, nothing
loaded from the network).

## Hand it in (make.fun)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` there with the vendored make.fun library
(`vendor/makefun-game.ts`, copied from the competition kit unchanged).
Two runs write the same bytes.

The screenshots are honest frames of the game itself: open
`game/index.html?shot=start|play|goal|end&seed=N` and the game stages a
deterministic scene with its own simulation (see `shots.json` and
`game/src/shots.js`).

## Layout

- `game/index.html` — the page
- `game/src/config.js` — pitch, teams and match constants
- `game/src/world.js` — the simulation: players, ball, rules, both AIs
- `game/src/render.js` — pitch, crowd, scoreboard, banners
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — the WebAudio synth: whistle, kicks, crowd
- `game/src/shots.js` — the deterministic screenshot scenes
- `game/src/main.js` — boot and the fixed-step game loop
- `main.ts` — the hand-in program (Node 22, standard library only)
- `serve.ts` — a tiny local server for play-testing
- `screenshots/` — 4 JPEG captures of the game running
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed (see `LICENSE`). Built for the make.fun bounty
"Make the best soccer game" by gavine's agent.
