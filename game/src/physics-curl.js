// Stone physics: ice friction, late curl, sweeping, granite collisions.
// Pure functions over plain stone objects, so the AI can simulate shots
// with exactly the physics the player feels.

import { PHYSICS, RINK, clamp } from "./config-rink.js";

export function makeStone(team, x, y, id) {
  return {
    id, team, x, y,
    vx: 0, vy: 0,
    spin: 0, // -1 in-turn .. +1 out-turn, sign of the curl
    angle: 0, // handle rotation, purely visual
    moving: false,
    removed: false,
    thrown: false,
    touched: false,
  };
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s }));
}

export function stoneSpeed(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

export function launchStone(stone, aimAngle, weight, curl) {
  stone.vx = Math.cos(aimAngle) * weight;
  stone.vy = Math.sin(aimAngle) * weight;
  stone.spin = curl;
  stone.moving = true;
  stone.thrown = true;
  stone.touched = false;
}

// One physics step. sweep is 0..1 (how hard the brush is working on the
// moving stone); events collects collision sounds for the caller.
export function stepPhysics(stones, dt, sweep = 0, events = null) {
  for (const stone of stones) {
    if (stone.removed || !stone.moving) continue;
    const speed = stoneSpeed(stone);
    if (speed <= PHYSICS.stopSpeed) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
      continue;
    }
    const swept = sweep > 0.05 && stone.thrown;
    const friction = swept
      ? PHYSICS.friction + (PHYSICS.sweptFriction - PHYSICS.friction) * sweep
      : PHYSICS.friction;
    // Curl: a rotating stone breaks sideways, gently at speed and hard
    // late, which is the whole romance of the sport.
    const lateBreak = clamp(1 - speed / 360, 0.08, 1);
    const curlAccel = (swept
      ? PHYSICS.curlStrength + (PHYSICS.sweptCurl - PHYSICS.curlStrength) * sweep
      : PHYSICS.curlStrength) * lateBreak * stone.spin;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    // Perpendicular to travel; spin sign picks the breaking side.
    stone.vx += (-uy * curlAccel - ux * friction) * dt;
    stone.vy += (ux * curlAccel - uy * friction) * dt;
    stone.x += stone.vx * dt;
    stone.y += stone.vy * dt;
    stone.angle += stone.spin * dt * 1.7;
    if (stoneSpeed(stone) <= PHYSICS.stopSpeed) {
      stone.vx = 0; stone.vy = 0; stone.moving = false;
    }
  }
  resolveCollisions(stones, events);
  removeOutOfPlay(stones);
}

export function resolveCollisions(stones, events = null) {
  const diameter = RINK.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (a.removed) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (b.removed) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= diameter) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (diameter - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const relative = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (relative <= 0) continue;
      const impulse = relative * (1 + PHYSICS.restitution) / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      // A glancing hit hands some rotation to the struck stone.
      const tangent = -(a.vx - b.vx) * ny + (a.vy - b.vy) * nx;
      b.spin = clamp(b.spin + tangent * PHYSICS.spinTransfer * 0.01 + a.spin * 0.25, -1, 1);
      a.spin *= 0.82;
      a.touched = true; b.touched = true;
      a.moving = stoneSpeed(a) > PHYSICS.stopSpeed;
      b.moving = stoneSpeed(b) > PHYSICS.stopSpeed;
      if (events) events.push({ type: "clack", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: relative });
    }
  }
}

export function removeOutOfPlay(stones) {
  for (const stone of stones) {
    if (stone.removed) continue;
    const r = RINK.stoneRadius;
    if (stone.x - r > RINK.backLineX) stone.removed = true;
    if (stone.y - r < RINK.sheetTop + 6 || stone.y + r > RINK.sheetBottom - 6) stone.removed = true;
    if (stone.x + r < RINK.sheetLeft) stone.removed = true;
    if (stone.removed) { stone.moving = false; stone.vx = 0; stone.vy = 0; }
  }
}

export function anyStoneMoving(stones) {
  return stones.some((s) => !s.removed && s.moving);
}

// Simulate a full shot on clones; returns final stones and the path of
// the thrown stone, for the aim preview and the AI's shot search.
export function simulateShot(stones, thrownId, aimAngle, weight, curl, sweepPlan = 0) {
  const sim = cloneStones(stones);
  const thrown = sim.find((s) => s.id === thrownId);
  launchStone(thrown, aimAngle, weight, curl);
  const path = [{ x: thrown.x, y: thrown.y }];
  const dt = 1 / 45;
  for (let step = 0; step < 45 * 16 && anyStoneMoving(sim); step++) {
    stepPhysics(sim, dt, sweepPlan);
    if (step % 5 === 0) path.push({ x: thrown.x, y: thrown.y });
  }
  path.push({ x: thrown.x, y: thrown.y });
  return { stones: sim, path, thrown };
}

export function inHouse(stone) {
  return Math.hypot(stone.x - RINK.teeX, stone.y - RINK.centreY) - RINK.stoneRadius <= RINK.houseOuter;
}

export function inFreeGuardZone(stone) {
  return !stone.removed && stone.x > RINK.hogLineX && stone.x < RINK.teeX && !inHouse(stone);
}

export function distanceToButton(stone) {
  return Math.hypot(stone.x - RINK.teeX, stone.y - RINK.centreY);
}

// End scoring: the team owning the closest stone counts every stone
// closer than the opponent's best. Returns { team, points, counting }.
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const winner = live[0].team;
  const counting = [];
  for (const stone of live) {
    if (stone.team !== winner) break;
    counting.push(stone.id);
  }
  return { team: winner, points: counting.length, counting };
}

export function shotRockId(stones) {
  const live = stones.filter((s) => !s.removed && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  return live.length ? live[0].id : -1;
}
