# Northlight Sheet — Championship Curling

A complete, original curling game in the browser: Ember v Glacier over
8 ends, eight stones a side, hammer and last-stone advantage, the free
guard zone, hog-line rule, blank ends, extra ends, and an AI skip that
searches real simulated shots before it calls draw, guard, freeze,
raise or takeout.

## Play

Serve the folder and open the game:

```sh
node serve.ts
# http://localhost:8080
```

Or open `game/index.html` from any static server. No network, no build
step, no dependencies — every file the game loads lives under `game/`.

- **Mouse** aims; the dotted line is the true curl path, ghost stone and all.
- **W/S** or the mouse wheel sets weight (guard → draw → takeout → peel).
- **Q/E** picks in-turn or out-turn; stones break late as they slow.
- **Space** delivers; **hold** Space or the mouse to sweep — sweeping
  stretches the stone and holds it straighter, brush trail and all.
- Shot-call buttons set the skip's plan; **P** pause, **M** mute, **H** help.
- Menu offers vs-AI (Club / Provincial / World), 2-player hotseat,
  and 4/6/8/10-end matches.

## Structure

- `game/src/config-rink.js` — rink geometry, teams, calls, physics constants
- `game/src/physics-curl.js` — friction, late curl, sweeping, collisions, scoring
- `game/src/ai-skip.js` — shot search over the true physics, position evaluation
- `game/src/game-state.js` — ends, hammer, throwing order, free-guard rule
- `game/src/render-sheet.js` — ice, house, stones, brush trail, scoreboard, overlays
- `game/src/audio-rink.js` — synthesized rumble, clack, swish and chimes
- `game/src/input-controls.js` — keyboard and mouse
- `game/src/main-game.js` — loop, delivery, AI turn, screenshot scenes
- `main.ts` — hands `game/` and `screenshots/` in with the dossier
- `test-physics.mjs` — headless physics and AI-vs-AI match checks

MIT licensed. Original names, art and sound throughout.
