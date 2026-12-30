// Sheet geometry, teams and tuning for Aurora Sheet Curling.
export const VIEW = { w: 1280, h: 600 };
export const SHEET = { x: 56, y: 54, w: 1168, h: 492, cy: 300 };
export const HACK = { x: 178, y: 300 };
export const HOUSE = { x: 1012, y: 300, r: 118 };
export const LINES = { nearHog: 392, farHog: 790, tee: 1012, back: 1152, centre: 640 };
export const STONE_R = 17;
export const PHYSICS = { friction: 86, curl: 17, restitution: 0.93, stopSpeed: 7 };
export const TEAMS = {
  you: { id: 'you', name: 'YOU', skip: 'Your rink', color: '#e63b4e', dark: '#8f1424', light: '#ffb3ba' },
  rival: { id: 'rival', name: 'MIRA FROST', skip: 'Mira Frost', color: '#f5b921', dark: '#9a6a00', light: '#ffe59a' },
};
export const DIFFICULTY = {
  rookie: { label: 'Rookie', angleError: 0.013, speedError: 20, sweep: 0.25 },
  club: { label: 'Club', angleError: 0.0065, speedError: 11, sweep: 0.55 },
  pro: { label: 'Pro Skip', angleError: 0.0026, speedError: 5, sweep: 0.85 },
};
export const SHOT_CALLS = {
  draw: { label: 'DRAW', speed: 384, hint: 'Curl it into the house and sit shot rock.' },
  guard: { label: 'GUARD', speed: 350, hint: 'Stop in front of the house and protect the button.' },
  takeout: { label: 'TAKEOUT', speed: 548, hint: 'Hit weight: remove the shot stone, roll to safety.' },
  freeze: { label: 'FREEZE', speed: 394, hint: 'Come to rest touching their stone — hard to move.' },
};
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
