// Headless checks: draw weight reaches the house, curl breaks late,
// sweeping stretches a stone, takeouts remove, and a full AI-vs-AI
// match finishes with a legal score. Run: node test-physics.mjs

import { DIFFICULTIES, RINK } from "./game/src/config-rink.js";
import { inHouse, makeStone, simulateShot } from "./game/src/physics-curl.js";
import { advanceAfterEnd, createMatch, settleShot } from "./game/src/game-state.js";
import { chooseAiShot } from "./game/src/ai-skip.js";

function check(name, condition) {
  if (!condition) throw new Error(`FAIL: ${name}`);
  console.log(`ok - ${name}`);
}

const lone = () => [makeStone(0, RINK.hackX, RINK.centreY, 1)];

const draw = simulateShot(lone(), 1, -0.07, 218, 1);
check("draw weight finishes in the house", inHouse(draw.thrown));
console.log(`  draw rest x=${draw.thrown.x.toFixed(0)} y=${draw.thrown.y.toFixed(0)} tee=${RINK.teeX}`);

const straight = simulateShot(lone(), 1, 0, 214, 0);
const curled = simulateShot(lone(), 1, 0, 214, 1);
check("curl breaks the stone sideways", Math.abs(curled.thrown.y - straight.thrown.y) > 25);
console.log(`  curl break ${(curled.thrown.y - straight.thrown.y).toFixed(0)}px`);

const unswept = simulateShot(lone(), 1, -0.045, 200, 1, 0);
const swept = simulateShot(lone(), 1, -0.045, 200, 1, 1);
check("sweeping stretches the stone", swept.thrown.x > unswept.thrown.x + 60);
console.log(`  swept +${(swept.thrown.x - unswept.thrown.x).toFixed(0)}px`);

const guard = makeStone(1, RINK.teeX - 20, RINK.centreY, 2);
const hit = simulateShot([...lone(), guard], 1, -0.012, 330, 1);
const struck = hit.stones.find((s) => s.id === 2);
check("takeout removes the struck stone", struck.removed || !inHouse(struck));

// Full match, both skips searching the true physics.
const state = createMatch({ ends: 8 });
state.started = true;
let shots = 0;
while (state.phase !== "matchSummary" && shots < 400) {
  if (state.phase === "endSummary") { advanceAfterEnd(state); continue; }
  const plan = chooseAiShot(state, DIFFICULTIES[2], () => 0.5);
  const sim = simulateShot(state.stones, state.currentStoneId, plan.angle, plan.weight, plan.curl);
  state.stones = sim.stones;
  settleShot(state);
  shots++;
}
check("AI-vs-AI match completes", state.phase === "matchSummary");
check("match score is legal", state.scores[0] !== state.scores[1] && state.scores[0] + state.scores[1] > 0);
console.log(`  final Ember ${state.scores[0]} - ${state.scores[1]} Glacier in ${shots} shots, ends ${state.endScores.map((r) => r.join("-")).join(" ")}`);
console.log("ALL CHECKS PASSED");
