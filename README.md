# Mirror Harbor — Spot the Difference

![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)
![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/alwi-betcoin/spot-difference-game-01/rank.svg)
![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/alwi-betcoin/spot-difference-game-01/reward.svg)

An entry for the make.fun bounty
[Make the best spot the difference game](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400).

Two pictures hang side by side: **ORIGINAL** and **MIRROR**. They look
identical — a harbor at dawn, a night market, an alpine observatory — but the
mirror has quietly changed a handful of details. A gull is missing. A clock
tells a different time. A lantern changed colour. Your job is to find every
change before the clock runs out.

Every scene is painted procedurally on a canvas — no image files, no fonts,
no libraries, no network. The two panels are drawn by the same code from the
same seed and the same animation clock, so they are pixel-identical
everywhere except at the planted differences. Water shimmers, steam curls
and the aurora drifts, but always in both panels at once: motion never
creates a fake difference.

## How to play

- **Click / tap** either picture where you think it differs from the other.
  A correct mark rings the spot with a numbered marker on **both** panels.
- The HUD always shows how many you have **found**, how many **remain**,
  your score, the countdown, your streak and your hints.
- **Wrong clicks** cost 25 points and 5 seconds, and break your streak.
- **Hints** (3 per scene, 50 points each) pulse a dashed ring around one
  difference you have not found yet.
- **Streaks** pay: consecutive finds earn +100, +115, +130… and finishing a
  scene converts leftover seconds into bonus points.
- Clear all three scenes for a final ledger: score, accuracy, total time
  and a grade from C to S.

## Controls

| Input | Action |
|---|---|
| Click / tap | Mark a difference on either panel |
| Arrow keys | Move the gold crosshair (Shift = faster) |
| Enter / Space | Mark at the crosshair (or press the overlay button) |
| H | Use a hint |
| P / Esc | Pause / resume |
| R | Restart the scene |

## The scenes

1. **Harbor at Dawn** — 7 differences, 150 seconds. A lighthouse, a clock
   tower, a sailboat and a cat on the dock, all in first light.
2. **Night Market** — 8 differences, 150 seconds. Noodle steam, fruit
   piles, string lights and one very suspicious sign.
3. **Alpine Observatory** — 9 differences, 180 seconds. Aurora, a telescope
   dome, a snowman, an owl, and a lot of snow to hide things in.

Differences are fair but not obvious: colours swapped, objects quietly
removed, hands and eyes and tails rearranged. Each one is clearly verifiable
once you know where to look — the footer lists everything you have found,
numbered to match the rings.

## Running it

Open `game/index.html` in any modern browser (serve the folder over HTTP so
ES modules load, e.g. `python3 -m http.server`). The game starts straight
into scene 1. `?shot=harbor|market|observatory|complete` renders the
deterministic poses used for the entry screenshots.

## Source layout

- `game/src/config.js` — canvas geometry, palette, scoring tuning, seeded RNG
- `game/src/scenes.js` — the three scene painters and their difference lists
- `game/src/state.js` — rules: scoring, timer, streaks, hints, level flow
- `game/src/render.js` — HUD, panels, markers, effects, overlays
- `game/src/input.js` — mouse, touch and keyboard
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/shots.js` — deterministic screenshot poses
- `game/src/main.js` — boot, resize, main loop
- `main.ts` — packages `game/` + `screenshots/` and writes `dossier.json`

MIT licensed; see `LICENSE`.
