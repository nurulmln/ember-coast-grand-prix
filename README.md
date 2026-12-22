# Ember Coast Grand Prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/nurulmln/ember-coast-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/nurulmln/ember-coast-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

Entered in the make.fun bounty: https://make.fun/bounty/best-kart-racer-game-20261222-1600

A complete kart racer in plain canvas 2D — no build step, no assets, no
network. Eight karts race five laps around a sunset island circuit with
item crates, drift boosts, boost pads and a dirt shortcut that only pays
off with a boost in hand.

## Play

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts        # then open http://localhost:8080
```

- **WASD / arrow keys** — drive
- **Shift / Space** — drift; release a charged drift for a mini-boost
- **E / right-click** — use the held item
- **Mouse** — hold to accelerate, pointer side steers
- **P** pause · **R** restart · **M** mute · **D** on the menu for demo mode

Grab the glowing `?` crates for a Turbo, a homing Ember Orb, an Oil Slick
or a Shield bubble. Leaders draw defence; the back of the pack draws speed,
so comebacks are always on. First kart across the finish after lap 5 wins.

## Layout

- `game/index.html`, `game/style.css` — page shell
- `game/js/track.js` — circuit geometry, grid, crates, scenery
- `game/js/kart.js` — kart state, grip/drift/boost physics, progress
- `game/js/items.js` — item roulette, projectiles, oil slicks
- `game/js/ai.js` — rival drivers and their item timing
- `game/js/render.js` — world, karts and particle drawing
- `game/js/hud.js` — HUD, minimap, menu, countdown, results
- `game/js/input.js`, `game/js/audio.js` — controls and procedural sound
- `game/js/main.js` — race orchestration and demo scenes
- `main.ts` — copies `game/` + `screenshots/` to the output directory and
  writes `dossier.json` via the kit's `vendor/makefun-game.ts`

MIT licensed; see `LICENSE`.
