# Aurora House — Curling Under Northern Lights

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/zeephanz/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/zeephanz/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Entry for [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125) on make.fun.

Original curling game: **Ember Foxes 🦊 vs Glacier Owls 🦉** on a top-down sheet
with the house, brush/sweep trail, and end + hammer 🔨 + score always on screen.

## Play
Open `game/index.html` in desktop Chrome (static, offline, no network), or serve
the folder with any static server.

- **Mouse** — aim line (dotted curl prediction)
- **Hold mouse / SPACE, release** — charge power and deliver
- **Q / E** — curl direction ↶ ↷ · **1 / 2 / 3** — guard / draw / takeout call
- **Wiggle mouse / hold SPACE while sliding** — sweep 🧹 (farther + straighter)
- **M** mute · **R** rematch · **Esc** title

Full match flow: 6 stones per team per end, 2/4/8 ends, AI skip (3 difficulties)
or 2-player hotseat, elastic stone collisions, hog-line and out-of-play removal,
closest-stone scoring, hammer passes to the team that did not score, end
scoreboard and a championship screen. All art, names and synthesized sounds
are original; no libraries, no assets, no network requests.

`main.ts` (Node 22) copies `game/` + `screenshots/` to `/output` and writes
`/output/dossier.json` via the vendored `vendor/makefun-game.ts`.
