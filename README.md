# Midnight Kickoff

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/ArtoClank/midnight-kickoff/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/ArtoClank/midnight-kickoff/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Five-a-side soccer under the floodlights. Two minutes, one winner.

**Ember FC** (you, red) vs **Azure FC** (blue). Move with WASD or the
arrow keys, sprint with Shift (stamina drains and refills), pass with X,
shoot with Space — hold it to charge a rising shot — or click the pitch
to shoot at the cursor. Tackles happen on contact. The nearest player to
the ball is yours; the keeper minds the goal on his own.

A match runs 2:00 on the clock. Goals bring a banner, confetti and a
roaring crowd. Throw-ins and goal kicks keep play moving, and at full
time you get the result and a rematch with R.

## Play it

Serve `game/` with any static server and open `game/index.html` in a
desktop browser. No build step, no network: every file it loads lives
under `game/`.

## Files

- `game/` — the game itself: `index.html` plus `src/` (config, random,
  audio, input, physics, players, ai, world, render, shots, main).
- `screenshots/` — 4 screenshots taken from the game's own code in a
  browser (`?shot=start|play|goal|end&seed=1`, see `shots.json`).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
