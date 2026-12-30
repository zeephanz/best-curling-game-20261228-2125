# Aurora Sheet — Curling

An original desktop-browser curling game: six ends, eight stones a side,
against Mira Frost, a rival skip who ghost-simulates hundreds of candidate
shots before every delivery. No network, no libraries — static files only.

## Play
Serve `game/` with any static server (`node serve.ts`, then open
http://localhost:8080) or open `game/index.html` in desktop Chrome.

- **Aim** mouse or ←/→ · **Weight** ↑/↓ or wheel · **Turn (curl)** Q/E
- **Shot calls** DRAW / GUARD / FREEZE / TAKEOUT set the weight
- **Deliver** SPACE or click · **Sweep** hold SPACE/mouse + wiggle while the
  stone slides: sweeping makes it run farther and curl less, with a visible
  brush trail and two sweepers working the ice
- Z house cam · F fast-forward · P pause · R restart · M mute · H help

Real rules in play: hammer throws last and passes to the team that did not
score (blank ends keep it), free-guard-zone protection for the first five
stones, hog-line removal, and only the team holding shot rock scores.

## Layout
- `game/src/config.js` — sheet geometry, teams, tuning
- `game/src/physics.js` — friction, curl, collisions, scoring, ghost shots
- `game/src/ai.js` — the rival skip's shot search
- `game/src/render.js` — pebbled ice, house, granite stones, brush trail
- `game/src/audio.js` — synthesized WebAudio rumble, clacks, sweeping, crowd
- `game/src/main.js` — match flow, input, ends and hammer
