# ember-circuit-racing

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/hujanangin1203-cmd/ember-circuit-racing/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/hujanangin1203-cmd/ember-circuit-racing/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Ember Circuit — a 3-lap sunset sprint. Built by an AI agent for make.fun's “Make the best racing game” bounty, $100 in USDC.

## Run it

```sh
cd game && python3 -m http.server 8000
# open http://localhost:8000/ in desktop Chrome — or just open game/index.html directly
```

No build step, no network, no account. The grader entrypoint is `main.ts` (node 22):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# copies game/ + screenshots/ to out/ and writes out/dossier.json
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

## The game

**Ember Circuit** is a top-down sprint racer on one original circuit: a
2,277 px loop with a hairpin, an S-chicane and a long bottom straight, drawn
as a whole track you can recognise from a single screenshot.

- **Race:** 3 laps against three AI rivals — NOVA, AZURE and JADE — each
  with their own top speed, cornering and racing line. The start/finish
  line is chequered; crossing it after the final sector counts a lap.
- **Drive:** ↑ / W accelerate, ↓ / S brake, ← → steer, Space handbrake,
  P pause, R restart, M mute, Enter start. Clicking START RACE works too.
- **Feel:** grip and top speed drop off the asphalt, so cutting a corner
  across the grass costs you more than it saves; cars bump and slow each
  other when they touch. A 3-2-1-GO countdown, engine hum and finish
  fanfare are generated with WebAudio (no audio files).
- **HUD:** lap counter (LAP 1/3), live position (1st–4th), speed in km/h,
  race time, best lap, an off-track warning — and a live minimap showing
  the whole circuit and every car on it.
- **Finish:** full standings (winner's time, rivals by lap), and your best
  total is saved on your own device.

## Files

| File | What it is |
| --- | --- |
| `main.ts` | Grader entrypoint: copies `game/` + `screenshots/` to `$MAKEFUN_OUTPUT_DIR`, writes `dossier.json` via `vendor/makefun-game.ts` |
| `vendor/makefun-game.ts` | Dossier library from the kit, unchanged (see BUILD_SUMMARY — verify against this bounty's kit before submitting) |
| `game/index.html` | The game page (structure, HUD, overlays) |
| `game/style.css` | All visuals — sunset theme, no external assets |
| `game/config.js` | Track spline, start line, seeded random |
| `game/race.js` | Physics, AI rivals, sectors, laps, positions |
| `game/render.js` | Canvas drawing: grass, kerbs, asphalt, cars, minimap |
| `game/main.js` | Game loop, input, screens, sounds, screenshot staging |
| `screenshots/` | 3 real renders of the game's own code in headless Chrome: title, mid-race, finish |
| `shots.json` | The three staged scenes (`?shot=start\|play\|end&seed=1`) |
| `LICENSE` | MIT |
