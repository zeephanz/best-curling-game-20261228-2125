// Northlight Sheet entry point: game loop, delivery, sweeping, the AI
// skip's turn, buttons, and deterministic screenshot scenes (?shot=).

import { DIFFICULTIES, PHYSICS, RINK, SHOT_CALLS, TEAMS, clamp } from "./config-rink.js";
import {
  anyStoneMoving, launchStone, simulateShot, stepPhysics, stoneSpeed,
} from "./physics-curl.js";
import {
  advanceAfterEnd, createMatch, currentStone, isHumanTurn, settleShot,
  setupShowcase, snapshotForFreeGuard,
} from "./game-state.js";
import { callNameForShot, chooseAiShot } from "./ai-skip.js";
import { RinkAudio } from "./audio-rink.js";
import { renderFrame } from "./render-sheet.js";
import { attachInput, buttonAt } from "./input-controls.js";

const canvas = document.getElementById("curling-canvas");
const ctx = canvas.getContext("2d");
const statusLine = document.getElementById("screen-reader-status");
const audio = new RinkAudio();
const params = new URLSearchParams(location.search);
const shotScene = params.get("shot");

let state = createMatch();
const ui = { buttons: [], preview: null, time: 0, menuOpen: false, muted: false };
let sweepHeld = false;
let aiTimer = 0;
let bannerTimer = 0;
let frozenForShot = false;

function announce(text) {
  state.commentary = text;
  statusLine.textContent = text;
}

function refreshPreview() {
  if (state.phase !== "aim" || !isHumanTurn(state)) {
    ui.preview = null;
    return;
  }
  ui.preview = simulateShot(
    state.stones, state.currentStoneId, state.aimAngle, state.weight, state.curl,
  );
}

function deliver(angle = state.aimAngle, weight = state.weight, curl = state.curl) {
  const stone = currentStone(state);
  if (!stone || state.phase !== "aim") return;
  audio.ensureStarted();
  snapshotForFreeGuard(state);
  launchStone(stone, angle, weight, curl);
  state.phase = "sliding";
  state.brushTrail = [];
  state.sweepHeat = 0;
  ui.preview = null;
  announce(`${TEAMS[stone.team].name} deliver stone ${state.shotNumber} — ${state.lastCallBanner || "away it goes"}.`);
}

function startAiTurn() {
  state.phase = "ai";
  aiTimer = 0.9;
  const difficulty = DIFFICULTIES[state.difficulty];
  const plan = chooseAiShot(state, difficulty);
  state.aiPlan = plan;
  state.call = plan.call;
  state.weight = plan.weight;
  state.curl = plan.curl;
  state.aimAngle = plan.angle;
  state.lastCallBanner = callNameForShot(plan.call);
  bannerTimer = 2.6;
  announce(`Glacier skip calls: ${state.lastCallBanner.toLowerCase()}.`);
}

function afterShotSettles() {
  const outcome = settleShot(state);
  audio.setRumble(0, false);
  if (outcome === "end") {
    audio.chime(state.phase === "matchSummary"
      ? state.winner === 0
      : state.lastEndResult && state.lastEndResult.team === 0);
    announce(state.commentary);
    return;
  }
  const team = TEAMS[state.turnTeam];
  state.lastCallBanner = "";
  announce(`${team.name} to throw stone ${state.shotNumber}. ${team.skip} studies the house.`);
  if (!isHumanTurn(state)) startAiTurn();
  else refreshPreview();
}

function update(dt) {
  ui.time += dt;
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0 && state.phase === "aim") state.lastCallBanner = "";
  }
  if (state.paused || ui.menuOpen || state.showHelp || frozenForShot) return;
  if (state.phase === "ai") {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      state.phase = "aim";
      const plan = state.aiPlan;
      deliver(plan.angle, plan.weight, plan.curl);
    }
    return;
  }
  if (state.phase !== "sliding") return;
  const stone = currentStone(state);
  const humanSweeping = sweepHeld && isHumanTurn(state);
  const aiSweeping = !isHumanTurn(state) && stone && stoneSpeed(stone) < 190;
  const target = humanSweeping || aiSweeping ? 1 : 0;
  state.sweep += (target - state.sweep) * Math.min(1, dt * 7);
  state.sweepHeat = clamp(state.sweepHeat + (state.sweep > 0.4 ? dt * 0.55 : -dt * 0.8), 0, 1);
  const events = [];
  // Fixed substeps keep collisions honest at any frame rate.
  const substeps = 3;
  for (let i = 0; i < substeps; i++) {
    stepPhysics(state.stones, dt / substeps, state.sweep, events);
  }
  for (const event of events) {
    if (event.type === "clack") {
      audio.clack(event.power);
      if (event.power > 130) announce("Granite on granite — that one echoes off the boards!");
    }
  }
  if (stone && !stone.removed) {
    audio.setRumble(stoneSpeed(stone), state.sweep > 0.4);
    if (state.sweep > 0.25 && Math.random() < 0.3) audio.swish();
    state.brushTrail.push({ x: stone.x, y: stone.y, life: 1 });
    if (state.brushTrail.length > 90) state.brushTrail.shift();
    for (const point of state.brushTrail) point.life *= 0.995;
  }
  if (!anyStoneMoving(state.stones)) afterShotSettles();
}

function newMatch() {
  const keep = {
    mode: state.mode, difficulty: state.difficulty, ends: state.totalEnds > 10 ? 8 : state.totalEnds,
  };
  state = createMatch(keep);
  state.started = true;
  ui.menuOpen = false;
  state.lastCallBanner = "END 1 — GOOD CURLING!";
  bannerTimer = 2.4;
  announce(`End 1: ${TEAMS[1 - state.hammer].name} throw first, ${TEAMS[state.hammer].name} hold hammer.`);
  if (!isHumanTurn(state)) startAiTurn();
  else refreshPreview();
}

function handleButton(id) {
  audio.ensureStarted();
  if (id.startsWith("call:")) {
    state.call = id.slice(5);
    const call = SHOT_CALLS.find((c) => c.id === state.call);
    state.weight = call.weight;
    state.lastCallBanner = callNameForShot(state.call);
    bannerTimer = 1.8;
    refreshPreview();
  } else if (id === "curl") {
    state.curl *= -1;
    state.aimAngle = -0.07 * state.curl;
    refreshPreview();
  } else if (id === "deliver") {
    if (state.phase === "aim" && isHumanTurn(state)) deliver();
  } else if (id === "menu") {
    ui.menuOpen = true;
  } else if (id === "resume") {
    ui.menuOpen = false;
  } else if (id === "help") {
    state.showHelp = true;
  } else if (id === "close-help") {
    state.showHelp = false;
  } else if (id === "mute") {
    ui.muted = audio.toggleMute();
  } else if (id.startsWith("mode:")) {
    state.mode = id.slice(5);
  } else if (id.startsWith("difficulty:")) {
    state.difficulty = Number(id.slice(11));
  } else if (id.startsWith("ends:")) {
    state.totalEnds = Number(id.slice(5));
  } else if (id === "new-match") {
    newMatch();
  } else if (id === "next-end") {
    advanceAfterEnd(state);
    state.lastCallBanner = `END ${state.end} — ${TEAMS[state.hammer].name} HAVE HAMMER`;
    bannerTimer = 2.4;
    announce(state.commentary);
    if (!isHumanTurn(state)) startAiTurn();
    else refreshPreview();
  }
}

attachInput(canvas, {
  onPointerMove(point) {
    if (state.phase !== "aim" || !isHumanTurn(state) || ui.menuOpen) return;
    const angle = Math.atan2(point.y - RINK.centreY, Math.max(60, point.x - RINK.hackX));
    state.aimAngle = clamp(angle, -0.16, 0.16);
    refreshPreview();
  },
  onPointerDown(point) {
    audio.ensureStarted();
    const button = buttonAt(ui.buttons, point);
    if (button) {
      if (button.id === "weight") {
        const fraction = clamp((point.x - button.x) / button.w, 0, 1);
        state.weight = PHYSICS.minWeight + fraction * (PHYSICS.maxWeight - PHYSICS.minWeight);
        refreshPreview();
        return;
      }
      if (button.id === "deliver" && state.phase === "sliding") sweepHeld = true;
      handleButton(button.id);
      return;
    }
    if (state.phase === "sliding") sweepHeld = true;
  },
  onPointerUp() {
    sweepHeld = false;
  },
  onWheel(deltaY) {
    if (state.phase !== "aim") return;
    state.weight = clamp(state.weight - Math.sign(deltaY) * 4, PHYSICS.minWeight, PHYSICS.maxWeight);
    refreshPreview();
  },
  onKeyDown(code, event) {
    audio.ensureStarted();
    if (code === "Space") {
      event.preventDefault();
      if (state.phase === "aim" && isHumanTurn(state) && !ui.menuOpen) deliver();
      else sweepHeld = true;
    } else if (code === "KeyW") {
      state.weight = clamp(state.weight + 3, PHYSICS.minWeight, PHYSICS.maxWeight);
      refreshPreview();
    } else if (code === "KeyS") {
      state.weight = clamp(state.weight - 3, PHYSICS.minWeight, PHYSICS.maxWeight);
      refreshPreview();
    } else if (code === "KeyQ" || code === "KeyE") {
      state.curl = code === "KeyQ" ? -1 : 1;
      refreshPreview();
    } else if (code === "ArrowLeft" || code === "ArrowRight") {
      state.aimAngle = clamp(state.aimAngle + (code === "ArrowLeft" ? -0.0025 : 0.0025), -0.16, 0.16);
      refreshPreview();
    } else if (code === "KeyP") {
      state.paused = !state.paused;
    } else if (code === "KeyM") {
      ui.muted = audio.toggleMute();
    } else if (code === "KeyH") {
      state.showHelp = !state.showHelp;
    } else if (code === "Escape") {
      ui.menuOpen = false;
      state.showHelp = false;
    } else if (code === "Enter") {
      if (state.phase === "endSummary") handleButton("next-end");
      else if (state.phase === "matchSummary") handleButton("new-match");
    }
  },
  onKeyUp(code) {
    if (code === "Space") sweepHeld = false;
  },
});

// Deterministic scenes for the entry screenshots: real game states,
// frozen on the frame that shows the sheet at its best.
function setupShotScene(name) {
  setupShowcase(state, name === "aim" ? "aim" : name);
  frozenForShot = true;
  if (name === "aim") {
    const stone = currentStone(state);
    stone.x = RINK.hackX; stone.y = RINK.centreY;
    stone.moving = false; stone.vx = 0; stone.vy = 0;
    state.phase = "aim";
    state.brushTrail = [];
    state.aimAngle = -0.08;
    refreshPreview();
  }
  if (name === "takeout") {
    const stone = currentStone(state);
    stone.x = RINK.teeX - 158; stone.y = RINK.centreY - 46;
    stone.vx = 300; stone.vy = 8; stone.moving = true;
    state.brushTrail = state.brushTrail.map((point, i, all) => ({
      ...point,
      x: RINK.hackX + 40 + (i / (all.length - 1)) * (stone.x - RINK.hackX - 60),
      y: RINK.centreY - 2 - (i / (all.length - 1)) * 42,
    }));
    state.phase = "sliding";
    state.sweep = 0;
    state.commentary = "Takeout weight! Glacier's shot rock is about to leave the house.";
  }
  if (name === "sweep") {
    state.commentary = "Sweepers on it — the stone stretches, the line holds.";
  }
}

if (shotScene) {
  setupShotScene(shotScene);
} else {
  setupShowcase(state, "aim");
  const stone = currentStone(state);
  stone.x = RINK.hackX; stone.y = RINK.centreY;
  stone.moving = false; stone.vx = 0; stone.vy = 0;
  state.phase = "aim";
  announce("End 7, Ember 5–4 Glacier. You have hammer: draw for two, or take out shot rock.");
  refreshPreview();
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  renderFrame(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
