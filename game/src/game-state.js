// Match state: ends, hammer, throwing order, free-guard rule, scoring,
// commentary. The renderer only reads this; input only calls it.

import { MATCH_DEFAULTS, RINK, SHOT_CALLS, TEAMS } from "./config-rink.js";
import {
  cloneStones, inFreeGuardZone, makeStone, scoreEnd, shotRockId,
} from "./physics-curl.js";

let nextStoneId = 1;

export function throwingOrder(hammerTeam, stonesPerTeam) {
  const order = [];
  for (let i = 0; i < stonesPerTeam; i++) {
    order.push(1 - hammerTeam, hammerTeam);
  }
  return order;
}

export function createMatch(options = {}) {
  const ends = options.ends || MATCH_DEFAULTS.ends;
  const state = {
    mode: options.mode || MATCH_DEFAULTS.mode,
    difficulty: options.difficulty ?? MATCH_DEFAULTS.difficulty,
    totalEnds: ends,
    stonesPerTeam: MATCH_DEFAULTS.stonesPerTeam,
    end: 1,
    hammer: 0,
    scores: [0, 0],
    endScores: [], // per end: [ember, glacier]
    stones: [],
    order: [],
    thrownCount: 0,
    turnTeam: 0,
    currentStoneId: -1,
    phase: "aim", // aim | sliding | ai | endSummary | matchSummary
    call: "draw",
    aimAngle: -0.07,
    weight: 214,
    curl: 1,
    sweep: 0,
    sweepHeat: 0,
    brushTrail: [],
    commentary: "Welcome to the Northlight Sheet.",
    lastCallBanner: "",
    paused: false,
    showHelp: false,
    started: false,
    winner: -1,
    snapshotBeforeShot: null,
    shotNumber: 1,
  };
  beginEnd(state, true);
  return state;
}

export function beginEnd(state, first = false) {
  state.stones = [];
  state.order = throwingOrder(state.hammer, state.stonesPerTeam);
  state.thrownCount = 0;
  state.phase = "aim";
  state.brushTrail = [];
  state.sweep = 0;
  placeNextStone(state);
  if (!first) {
    state.commentary = `End ${state.end}: ${TEAMS[state.hammer].name} hold the hammer.`;
  }
}

export function placeNextStone(state) {
  if (state.thrownCount >= state.order.length) return null;
  state.turnTeam = state.order[state.thrownCount];
  const stone = makeStone(state.turnTeam, RINK.hackX, RINK.centreY, nextStoneId++);
  state.stones.push(stone);
  state.currentStoneId = stone.id;
  state.shotNumber = state.thrownCount + 1;
  const call = SHOT_CALLS.find((c) => c.id === state.call) || SHOT_CALLS[0];
  state.weight = call.weight;
  state.aimAngle = -0.07 * state.curl;
  return stone;
}

export function currentStone(state) {
  return state.stones.find((s) => s.id === state.currentStoneId) || null;
}

export function stonesRemaining(state, team) {
  return state.order.slice(state.thrownCount).filter((t) => t === team).length;
}

export function isHumanTurn(state) {
  if (state.mode === "hotseat" || state.mode === "practice") return true;
  return state.turnTeam === 0;
}

export function snapshotForFreeGuard(state) {
  state.snapshotBeforeShot = cloneStones(state.stones);
}

// Free guard zone: among the first four stones of an end, an opponent
// guard may not be removed from play. Violation restores the guard and
// removes the thrown stone, exactly as the rule book orders.
export function enforceFreeGuard(state) {
  if (state.thrownCount >= 4 || !state.snapshotBeforeShot) return false;
  const thrown = currentStone(state);
  if (!thrown) return false;
  for (const before of state.snapshotBeforeShot) {
    if (before.team === thrown.team || before.id === thrown.id) continue;
    if (!inFreeGuardZone(before)) continue;
    const now = state.stones.find((s) => s.id === before.id);
    if (now && now.removed) {
      now.x = before.x; now.y = before.y;
      now.vx = 0; now.vy = 0; now.moving = false; now.removed = false;
      thrown.removed = true; thrown.moving = false;
      state.commentary = "Free-guard violation: guard restored, thrown stone removed.";
      return true;
    }
  }
  return false;
}

export function settleShot(state) {
  const thrown = currentStone(state);
  // Hog line: a stone that stops short without touching anything is out.
  if (thrown && !thrown.removed && !thrown.touched
      && thrown.x + RINK.stoneRadius < RINK.hogLineX) {
    thrown.removed = true;
    state.commentary = "Short of the hog line — stone removed.";
  }
  enforceFreeGuard(state);
  state.thrownCount += 1;
  state.brushTrail = [];
  state.sweep = 0;
  state.snapshotBeforeShot = null;
  if (state.thrownCount >= state.order.length) {
    finishEnd(state);
    return "end";
  }
  placeNextStone(state);
  state.phase = "aim";
  return "next";
}

export function finishEnd(state) {
  const result = scoreEnd(state.stones);
  const row = [0, 0];
  if (result.team >= 0) {
    row[result.team] = result.points;
    state.scores[result.team] += result.points;
    // Scoring team gives up the hammer; a blank end keeps it.
    state.hammer = 1 - result.team;
    state.commentary = `${TEAMS[result.team].name} score ${result.points} in end ${state.end}.`;
  } else {
    state.commentary = `Blank end ${state.end} — hammer stays with ${TEAMS[state.hammer].name}.`;
  }
  state.endScores.push(row);
  state.lastEndResult = result;
  const tied = state.scores[0] === state.scores[1];
  if (state.end >= state.totalEnds && !tied) {
    state.winner = state.scores[0] > state.scores[1] ? 0 : 1;
    state.phase = "matchSummary";
  } else {
    if (state.end >= state.totalEnds && tied) state.totalEnds += 1; // extra end
    state.phase = "endSummary";
  }
  return result;
}

export function advanceAfterEnd(state) {
  state.end += 1;
  beginEnd(state);
}

export function liveScorePreview(state) {
  return scoreEnd(state.stones);
}

export function shotRockTeam(state) {
  const id = shotRockId(state.stones);
  const stone = state.stones.find((s) => s.id === id);
  return stone ? stone.team : -1;
}

// A dramatic mid-end position for the opening screen and screenshots:
// end 7, Ember 5–4 Glacier, guards up, shot rock buried, hammer live.
export function setupShowcase(state, variant = "cover") {
  state.end = 7;
  state.totalEnds = 8;
  state.scores = [5, 4];
  state.endScores = [[2, 0], [0, 1], [1, 0], [0, 2], [2, 0], [0, 1]];
  state.hammer = 0;
  state.started = true;
  state.stones = [];
  const put = (team, x, y) => {
    const s = makeStone(team, x, y, nextStoneId++);
    s.thrown = true;
    state.stones.push(s);
    return s;
  };
  put(1, RINK.teeX - 18, RINK.centreY - 44); // glacier shot rock, top four-foot
  put(0, RINK.teeX + 52, RINK.centreY + 44); // ember counting second
  put(0, RINK.teeX - 72, RINK.centreY + 66); // ember in the eight-foot
  put(1, RINK.teeX + 88, RINK.centreY - 58); // glacier wide
  put(0, RINK.teeX - 252, RINK.centreY - 68); // centre guard, high side
  put(1, RINK.teeX - 196, RINK.centreY + 84); // corner guard
  put(1, RINK.teeX - 120, RINK.centreY - 118); // glacier guard wing
  state.order = throwingOrder(0, state.stonesPerTeam);
  state.thrownCount = 9; // seven stones played, ember to throw eighth... order index 9 = hammer team
  state.turnTeam = state.order[state.thrownCount];
  const live = put(state.turnTeam, RINK.hackX + 432, RINK.centreY - 30);
  live.moving = variant === "cover" || variant === "sweep";
  live.vx = live.moving ? 148 : 0;
  live.vy = live.moving ? 9 : 0;
  live.spin = 1;
  state.currentStoneId = live.id;
  state.call = variant === "takeout" ? "takeout" : "draw";
  state.weight = variant === "takeout" ? 322 : 218;
  state.curl = 1;
  state.aimAngle = -0.07;
  state.phase = live.moving ? "sliding" : "aim";
  state.sweep = variant === "sweep" || variant === "cover" ? 0.9 : 0;
  state.lastCallBanner = variant === "takeout"
    ? "TAKEOUT — HIT AND ROLL" : "DRAW TO THE BUTTON";
  state.commentary = "End 7: Glacier sit shot rock. Ember with hammer, drawing for two.";
  // A glossy brush trail behind the travelling stone.
  state.brushTrail = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    state.brushTrail.push({
      x: RINK.hackX + 40 + t * 392,
      y: RINK.centreY - 2 - Math.sin(t * 2.2) * 13 + t * -26,
      life: 1 - t * 0.4,
    });
  }
  if (variant === "score") {
    state.phase = "endSummary";
    state.lastEndResult = scoreEnd(state.stones);
    state.scores = [5, 5];
    state.endScores = [...state.endScores, [0, 1]];
    state.hammer = 0;
    state.commentary = "Measure it: Glacier steal one, 5–5 into the last end.";
  }
  return state;
}
