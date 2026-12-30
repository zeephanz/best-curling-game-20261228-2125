// Stone physics: ice friction, curl from rotation, elastic take-outs, scoring.
import { HACK, HOUSE, LINES, PHYSICS, SHEET, STONE_R, clamp, dist } from './config.js';

export function makeStone(team, order) {
  return { team, order, x: HACK.x, y: HACK.y, vx: 0, vy: 0, spin: 0, angle: 0,
    active: true, delivered: false, touched: false, trail: [], fade: 1, id: `${team}-${order}` };
}
export function launch(stone, aimAngle, speed, spin) {
  stone.vx = Math.cos(aimAngle) * speed;
  stone.vy = Math.sin(aimAngle) * speed;
  stone.spin = spin;
  stone.delivered = true;
}
export const speedOf = (s) => Math.hypot(s.vx, s.vy);
export const isMoving = (stones) => stones.some((s) => s.active && speedOf(s) > PHYSICS.stopSpeed);

// Advance every stone one step. sweep = 0..1 brush intensity on the delivered stone:
// sweeping warms the ice, so the stone runs farther and curls less (the real effect).
export function stepStones(stones, dt, sweep = 0, events = []) {
  for (const s of stones) {
    if (!s.active) continue;
    const sp = speedOf(s);
    if (sp <= 0) continue;
    const isDelivered = s.delivered && !s.touched;
    const fr = PHYSICS.friction * (isDelivered ? 1 - 0.48 * sweep : 1);
    // Curl grows as the stone slows: late break, like real ice.
    const curlAmt = PHYSICS.curl * s.spin * clamp(1.25 - sp / 520, 0.12, 1) *
      (isDelivered ? 1 - 0.62 * sweep : 1);
    const px = -s.vy / sp, py = s.vx / sp; // left-hand perpendicular
    s.vx += px * curlAmt * dt;
    s.vy += py * curlAmt * dt;
    const nsp = Math.max(0, speedOf(s) - fr * dt);
    if (nsp <= PHYSICS.stopSpeed && sp < 26) { s.vx = 0; s.vy = 0; }
    else { const k = nsp / speedOf(s); s.vx *= k; s.vy *= k; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 1.7;
    if (s.y < SHEET.y + STONE_R || s.y > SHEET.y + SHEET.h - STONE_R || s.x > LINES.back + 46) {
      if (s.active) events.push({ type: 'out', stone: s });
      s.active = false; s.vx = 0; s.vy = 0;
    }
  }
  // Stone-on-stone: equal masses, near-elastic, spin partly transferred.
  for (let i = 0; i < stones.length; i++) for (let j = i + 1; j < stones.length; j++) {
    const a = stones[i], b = stones[j];
    if (!a.active || !b.active) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = STONE_R * 2;
    if (d === 0 || d >= min) continue;
    const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
    a.x -= nx * overlap; a.y -= ny * overlap;
    b.x += nx * overlap; b.y += ny * overlap;
    const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    if (rel <= 0) continue;
    const impulse = rel * (1 + PHYSICS.restitution) / 2;
    a.vx -= impulse * nx; a.vy -= impulse * ny;
    b.vx += impulse * nx; b.vy += impulse * ny;
    const spinSwap = (a.spin - b.spin) * 0.22;
    a.spin -= spinSwap; b.spin += spinSwap;
    a.touched = b.touched = true;
    events.push({ type: 'hit', a, b, power: rel });
  }
  return events;
}

// Ghost-run a delivery for the aim line and the AI: same integrator, cloned stones.
export function simulateShot(stones, team, aimAngle, speed, spin, sweep = 0) {
  const clones = stones.filter((s) => s.active).map((s) => ({ ...s, trail: [] }));
  const shot = makeStone(team, 99);
  launch(shot, aimAngle, speed, spin);
  clones.push(shot);
  const path = [{ x: shot.x, y: shot.y }];
  let hitAt = null;
  for (let t = 0; t < 14; t += 1 / 60) {
    const ev = stepStones(clones, 1 / 60, sweep, []);
    if (!hitAt && ev.some((e) => e.type === 'hit')) hitAt = { x: shot.x, y: shot.y };
    if (path.length === 0 || dist(path[path.length - 1], shot) > 26) path.push({ x: shot.x, y: shot.y });
    if (!isMoving(clones)) break;
  }
  return { path, end: { x: shot.x, y: shot.y, active: shot.active }, hitAt, stones: clones };
}

export function inHouse(s) { return s.active && dist(s, HOUSE) <= HOUSE.r + STONE_R; }
export function inFreeGuardZone(s) {
  return s.active && s.x > LINES.farHog && s.x < LINES.tee - 6 && Math.abs(s.y - HOUSE.y) < HOUSE.r && !inHouse(s);
}
// Curling scoring: only the team with shot rock scores, one per stone beating the best rival stone.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse).sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  if (!live.length) return { team: null, points: 0, shotRock: null };
  const winner = live[0].team;
  const bestOther = live.find((s) => s.team !== winner);
  const limit = bestOther ? dist(bestOther, HOUSE) : Infinity;
  const points = live.filter((s) => s.team === winner && dist(s, HOUSE) < limit).length;
  return { team: winner, points, shotRock: live[0] };
}
export function shotRock(stones) {
  const live = stones.filter(inHouse).sort((a, b) => dist(a, HOUSE) - dist(b, HOUSE));
  return live[0] || null;
}
// Position value used by the AI and the live "who is counting" readout.
export function evaluatePosition(stones, team) {
  const mine = stones.filter((s) => s.active && s.team === team);
  const theirs = stones.filter((s) => s.active && s.team !== team);
  const sc = scoreEnd(stones);
  let v = 0;
  if (sc.team === team) v += 100 + sc.points * 55;
  else if (sc.team) v -= 100 + sc.points * 55;
  for (const s of mine) {
    const d = dist(s, HOUSE);
    if (d < HOUSE.r) v += 26 * (1 - d / HOUSE.r);
    if (inFreeGuardZone(s) && Math.abs(s.y - HOUSE.y) < 46) v += 17; // centre guard
  }
  for (const s of theirs) if (inFreeGuardZone(s) && Math.abs(s.y - HOUSE.y) < 46) v -= 13;
  const myBest = Math.min(...mine.map((s) => dist(s, HOUSE)), 999);
  const theirBest = Math.min(...theirs.map((s) => dist(s, HOUSE)), 999);
  v += clamp((theirBest - myBest) / 6, -24, 24);
  return v;
}
