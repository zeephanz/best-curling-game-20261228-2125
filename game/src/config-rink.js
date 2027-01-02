// Northlight Sheet rink geometry, teams, shot calls and match defaults.
// One clear job: every shared constant the rest of the game reads.

export const VIEW = { width: 1280, height: 720 };

export const RINK = {
  sheetLeft: 56,
  sheetRight: 1224,
  sheetTop: 138,
  sheetBottom: 622,
  centreY: 380,
  hackX: 148,
  hogLineX: 372,
  teeX: 1006,
  backLineX: 1172,
  houseOuter: 148,
  houseMiddle: 98,
  houseInner: 52,
  button: 20,
  stoneRadius: 17,
};

export const TEAMS = [
  {
    id: "ember",
    name: "EMBER",
    short: "EMB",
    skip: "Skip Mara Venn",
    stone: "#e8442e",
    stoneDark: "#8f1d10",
    stoneLight: "#ffb199",
    ink: "#ffffff",
  },
  {
    id: "glacier",
    name: "GLACIER",
    short: "GLA",
    skip: "Skip Ivo Sleet",
    stone: "#1479c9",
    stoneDark: "#073d6e",
    stoneLight: "#a8dcff",
    ink: "#ffffff",
  },
];

export const SHOT_CALLS = [
  { id: "draw", label: "DRAW", hint: "Bury it on the button", weight: 218, colour: "#0b7a55" },
  { id: "guard", label: "GUARD", hint: "Park a sentry out front", weight: 190, colour: "#7a4fd0" },
  { id: "freeze", label: "FREEZE", hint: "Kiss the shot rock and stay", weight: 226, colour: "#0e7c86" },
  { id: "takeout", label: "TAKEOUT", hint: "Hit it hard, roll to cover", weight: 318, colour: "#c22e1f" },
  { id: "raise", label: "RAISE", hint: "Tap your own guard in", weight: 262, colour: "#b96a00" },
];

export const DIFFICULTIES = [
  { id: "club", label: "CLUB", aiError: 0.055, aiSearch: 90 },
  { id: "provincial", label: "PROVINCIAL", aiError: 0.028, aiSearch: 170 },
  { id: "world", label: "WORLD", aiError: 0.012, aiSearch: 260 },
];

export const MATCH_DEFAULTS = {
  ends: 8,
  stonesPerTeam: 8,
  mode: "ai", // "ai" | "hotseat" | "practice"
  difficulty: 1,
};

export const PHYSICS = {
  friction: 27.5, // px/s^2 of honest ice drag at rest weight
  sweptFriction: 24.3, // hard sweeping stretches a stone a few metres
  curlStrength: 7.6, // late break: grows as the stone slows
  sweptCurl: 3.4, // sweeping also holds the line straighter
  restitution: 0.93, // granite on granite, lively but not billiards
  spinTransfer: 0.16,
  stopSpeed: 3.2,
  minWeight: 142,
  maxWeight: 392,
};

export function weightLabel(weight) {
  if (weight < 176) return "GUARD WEIGHT";
  if (weight < 204) return "DRAW WEIGHT";
  if (weight < 238) return "BUTTON WEIGHT";
  if (weight < 282) return "HIT & ROLL";
  if (weight < 338) return "TAKEOUT";
  return "PEEL WEIGHT";
}

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return function nextSeededValue() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
