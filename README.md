# Tidebound Tactics — The Sea Takes a Row Every Round: 120 Maps, 60 Classes, 80 Abilities, 24 Commanders, 120 Puzzles, 96 Achievements, 48 Relics

[![make.fun competition](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Cloud-vvvvv/tidebound-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Cloud-vvvvv/tidebound-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game where the map itself is sinking. **Every round the tide
rises and floods the next row of low tiles touching the water.** Sandbars drown
first, then meadows, then hills — levees, bridges and tideforts hold longest.
Units caught by the flood take damage and are shoved to dry land, or drown.
Swimmers and fliers ignore it. Hold the high ground, read the orange warning
row, and finish the objective before the sea takes the field.

## Depth

- **120 maps** — a 60-map campaign (10 chapters × 6) plus 60 Charted Waters
  maps (10 regions × 6), six objective types (rout, seize, defend, escort,
  survive, boss — 10 of each in both sets), stars and separate progress
  tracking for each set
- **60 unit classes** — spearmen to wyvern riders, ballistae to war turtles,
  four movement types (foot, cavalry, flier, swimmer) plus siege engines
- **80 abilities** — charge, volley splash, riptide knockback, venom, lifedrain,
  tide blink, inspire, deepcall summons and more, every one used by at least
  one class and wired into combat math by kind and magnitude
- **24 commanders** (12 power kinds) with castable powers: delay the tide,
  flood on your terms, rally the fleet, revive the fallen, call the Crown of
  the Deep
- **48 tide relics** — win a campaign or Charted Waters map and choose one of
  three rewards, one always a rarity-weighted relic you don't own yet. Relics
  equip across your force (one per slot per unit): stat boosts, granted
  abilities, flood immunity, healing on kills, healing in floodwater
- **20 terrain types** whose elevation decides the flood order
- **6 modes** — Campaign, Charted Waters, seeded Skirmish, Endless Tide
  survival waves, 120 one-turn Trial Puzzles, 24-rung Commander Ladder
  (rivals cast powers too)
- **96 achievements**, 3 difficulties, damage forecast before every attack,
  undo move, danger-zone toggle, turn-order strip, tide gauge, battle log,
  score / rank / stars victory screen, "why you fell" defeat summary
- Enemy AI that focus-fires, hunts your escort, heals its own, summons tide
  spirits, and refuses to end its turn on tiles the tide has marked
- Keyboard + mouse, synthesized WebAudio sound, code-drawn canvas art with
  animated sprites, deterministic seeded RNG, progress saved in localStorage

## How to play

Click a blue unit: cyan tiles are its move range, red frames its attack range.
Click a tile to move (U undoes), click an enemy once for the damage forecast,
again to strike. Orange `!` tiles flood next round — do not end your turn
there unless you swim or fly. Fighting charges your commander power; at 100%
press P. Between maps, pick a reward — bonuses, a recruit, or a tide relic
that equips to your whole force. Keys: arrows/WASD + Enter, Tab next unit,
E end turn, G danger zone, Esc back.

## Run

Static files, no build step, no network:

```sh
node serve.ts        # http://localhost:8080
node test.mjs        # 42 engine tests
node capture.mjs     # re-shoot screenshots + headless playthrough
```

Or open `game/index.html` through any static HTTP server.

## Layout

- `game/src/data-classes.js` — terrain, classes, abilities, commanders, achievements, modes
- `game/src/data-maps.js` — 60 authored campaign maps, 60 Charted Waters maps, 120 trial puzzles
- `game/src/data-items.js` — 48 tide relics with machine-readable effects
- `game/src/tide.js` — the flood-front rules
- `game/src/engine.js` — battle engine (pure logic, runs under node for tests)
- `game/src/ai.js` — enemy AI
- `game/src/render.js` / `main.js` / `input.js` / `sound.js` / `shots.js` — UI

MIT licensed. All names, art, sounds and levels are original.
