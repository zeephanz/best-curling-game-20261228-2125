// The opposing skip: reads the house, names a call, and searches real
// simulated shots (angle x weight x curl) for the best expected end.

import { RINK, clamp } from "./config-rink.js";
import {
  cloneStones, distanceToButton, inFreeGuardZone, inHouse,
  launchStone, scoreEnd, simulateShot,
} from "./physics-curl.js";

// How good a resting position is for `team`: counting stones are gold,
// shot rock with a guard in front is a plan, exposed stones are bait.
export function evaluatePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += result.points * 100;
  if (result.team === 1 - team) value -= result.points * 100;
  for (const stone of stones) {
    if (stone.removed) continue;
    const mine = stone.team === team;
    const sign = mine ? 1 : -1;
    if (inHouse(stone)) {
      value += sign * clamp(46 - distanceToButton(stone) * 0.24, 4, 46);
      if (stone.x < RINK.teeX - 30) value += sign * 7; // buried behind the tee line is safer
    } else if (inFreeGuardZone(stone)) {
      const guarding = Math.abs(stone.y - RINK.centreY) < 120;
      value += sign * (guarding ? 13 : 5);
    }
  }
  return value;
}

function candidateTargets(stones, team, stonesLeft) {
  const targets = [];
  const opponents = stones.filter((s) => !s.removed && s.team !== team && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const mine = stones.filter((s) => !s.removed && s.team === team)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  // Draws: button, and tucked behind cover on both wings.
  targets.push({ call: "draw", x: RINK.teeX, y: RINK.centreY, weight: 218 });
  targets.push({ call: "draw", x: RINK.teeX - 44, y: RINK.centreY - 58, weight: 212 });
  targets.push({ call: "draw", x: RINK.teeX - 44, y: RINK.centreY + 58, weight: 212 });
  targets.push({ call: "draw", x: RINK.teeX + 40, y: RINK.centreY, weight: 228 });
  // Centre guard, the classic first stone with hammer.
  targets.push({ call: "guard", x: RINK.teeX - 268, y: RINK.centreY, weight: 186 });
  targets.push({ call: "guard", x: RINK.teeX - 214, y: RINK.centreY - 66, weight: 192 });
  targets.push({ call: "guard", x: RINK.teeX - 214, y: RINK.centreY + 66, weight: 192 });
  for (const foe of opponents.slice(0, 3)) {
    targets.push({ call: "takeout", x: foe.x, y: foe.y, weight: 322 });
    targets.push({ call: "takeout", x: foe.x, y: foe.y, weight: 356 });
    targets.push({ call: "freeze", x: foe.x - 36, y: foe.y, weight: 216 });
  }
  for (const own of mine.slice(0, 2)) {
    if (!inHouse(own)) targets.push({ call: "raise", x: own.x, y: own.y, weight: 258 });
  }
  if (stonesLeft <= 2 && opponents.length) {
    targets.push({ call: "takeout", x: opponents[0].x, y: opponents[0].y, weight: 384 });
  }
  return targets;
}

// Search: for each named target, sweep aim offsets, weights and both
// turns through the true physics, keep the best, then add human error.
export function chooseAiShot(state, difficulty, random = Math.random) {
  const team = state.turnTeam;
  const stonesLeft = state.order.length - state.thrownCount;
  const targets = candidateTargets(state.stones, team, stonesLeft);
  const budget = difficulty.aiSearch;
  let best = null;
  let tried = 0;
  for (const target of targets) {
    for (const curl of [1, -1]) {
      for (const weightDelta of [-12, -5, 0, 5, 12]) {
        for (const aimDelta of [-0.014, -0.006, 0, 0.006, 0.014]) {
          if (tried++ > budget * 3) break;
          const baseAngle = Math.atan2(target.y - RINK.centreY, target.x - RINK.hackX);
          // Aim off the line so the late break walks the stone home.
          const curlCompensation = curl * (target.call === "takeout" ? 0.02 : 0.07);
          const angle = baseAngle - curlCompensation + aimDelta;
          const weight = target.weight + weightDelta;
          const sim = simulateShot(state.stones, state.currentStoneId, angle, weight, curl);
          const value = evaluatePosition(sim.stones, team)
            + (target.call === "guard" && state.thrownCount < 2 ? 6 : 0);
          if (!best || value > best.value) {
            best = { call: target.call, angle, weight, curl, value, target };
          }
        }
      }
    }
  }
  const error = difficulty.aiError;
  best.angle += (random() - 0.5) * 2 * error * 0.22;
  best.weight += (random() - 0.5) * 2 * error * 130;
  best.weight = clamp(best.weight, 150, 392);
  return best;
}

export function callNameForShot(call) {
  return {
    draw: "DRAW TO THE BUTTON",
    guard: "CENTRE GUARD",
    freeze: "FREEZE ON SHOT ROCK",
    takeout: "TAKEOUT — HIT AND ROLL",
    raise: "RAISE THE GUARD IN",
  }[call] || "DRAW";
}

// Quick self-check used by the headless test: an AI stone must be able
// to reach the house from the hack at draw weight.
export function aiCanReachHouse() {
  const stones = [{ id: 0, team: 0, x: RINK.hackX, y: RINK.centreY, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, removed: false, thrown: false, touched: false }];
  const sim = cloneStones(stones);
  launchStone(sim[0], -0.045, 214, 1);
  return sim[0].vx > 200;
}
