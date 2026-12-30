// Mira Frost, the rival skip: searches aim/weight/turn by ghost-simulating shots.
import { DIFFICULTY, HACK, HOUSE, clamp } from './config.js';
import { evaluatePosition, simulateShot } from './physics.js';

export function planAiShot(stones, difficultyKey, thrownThisEnd) {
  const diff = DIFFICULTY[difficultyKey] || DIFFICULTY.club;
  const baseAngle = Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x);
  let best = null;
  const speeds = [318, 338, 352, 364, 374, 382, 390, 400, 414, 434, 462, 498, 540, 588];
  for (const speed of speeds) for (let da = -0.055; da <= 0.055; da += 0.011) for (const spin of [-1.4, -0.7, 0, 0.7, 1.4]) {
    const sim = simulateShot(stones, 'rival', baseAngle + da, speed, spin, diff.sweep * 0.5);
    let value = evaluatePosition(sim.stones, 'rival');
    if (!sim.end.active) value -= 34;                       // through the house / out
    if (sim.end.x < 790 && !sim.hitAt) value -= 60;          // hog-line violation
    if (thrownThisEnd >= 6 && speed > 500) value += 6;       // late-end hit weight is live
    value += Math.random() * 2.5;                            // variety between equals
    if (!best || value > best.value) best = { value, angle: baseAngle + da, speed, spin, sim };
  }
  // Execution error by difficulty: a Pro Skip rarely misses her line.
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  best.angle += gauss() * diff.angleError;
  best.speed = clamp(best.speed + gauss() * diff.speedError, 280, 640);
  best.call = best.speed > 500 ? 'TAKEOUT' : best.endGuard ? 'GUARD' :
    (best.sim.end.x < 940 && !best.sim.hitAt ? 'GUARD' : 'DRAW');
  if (best.sim.hitAt && best.speed <= 500) best.call = 'FREEZE';
  return best;
}
export function describeCall(call, teamName) {
  return {
    DRAW: `${teamName} calls the DRAW — curl it to the button`,
    GUARD: `${teamName} calls a GUARD — protect the house`,
    TAKEOUT: `${teamName} calls the TAKEOUT — hit weight!`,
    FREEZE: `${teamName} calls the FREEZE — sit on their stone`,
  }[call] || `${teamName} delivers`;
}
