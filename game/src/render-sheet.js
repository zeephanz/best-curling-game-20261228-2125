// Rendering the Northlight Sheet: arena, ice, house, stones, brush
// trail, aim preview, scoreboard, call buttons and overlays.
// Everything is drawn from state each frame; buttons register their
// rectangles into ui.buttons for the input module.

import { DIFFICULTIES, RINK, SHOT_CALLS, TEAMS, VIEW, seededRandom, weightLabel } from "./config-rink.js";
import { scoreEnd, shotRockId } from "./physics-curl.js";
import { currentStone, liveScorePreview, stonesRemaining } from "./game-state.js";

const PEBBLE = (() => {
  const rand = seededRandom(20261228);
  return Array.from({ length: 900 }, () => ({
    x: RINK.sheetLeft + rand() * (RINK.sheetRight - RINK.sheetLeft),
    y: RINK.sheetTop + rand() * (RINK.sheetBottom - RINK.sheetTop),
    r: 0.6 + rand() * 1.5,
    a: 0.05 + rand() * 0.13,
  }));
})();

const SCRATCHES = (() => {
  const rand = seededRandom(777);
  return Array.from({ length: 70 }, () => ({
    x: RINK.sheetLeft + rand() * 1050,
    y: RINK.sheetTop + 20 + rand() * 440,
    len: 40 + rand() * 180,
    bend: (rand() - 0.5) * 26,
  }));
})();

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawButton(ctx, ui, id, x, y, w, h, label, options = {}) {
  const { fill = "#12365e", ink = "#ffffff", active = false, font = 17 } = options;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.35)";
  ctx.shadowBlur = active ? 0 : 6;
  ctx.shadowOffsetY = 2;
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  if (active) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#ffd34d";
    ctx.stroke();
  }
  ctx.fillStyle = ink;
  ctx.font = `800 ${font}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.restore();
  ui.buttons.push({ id, x, y, w, h });
}

export function drawArenaBackdrop(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, "#0d2c52");
  grad.addColorStop(0.18, "#0a1f3c");
  grad.addColorStop(1, "#050d1c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Crowd: three dotted rows of winter coats under the lights.
  const rand = seededRandom(42);
  const coats = ["#c94f42", "#3f7fbf", "#e0b64f", "#5aa469", "#8d6cc9", "#d9d9d9"];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 110; i++) {
      ctx.fillStyle = coats[Math.floor(rand() * coats.length)];
      ctx.globalAlpha = 0.5 + rand() * 0.5;
      ctx.beginPath();
      ctx.arc(14 + i * 11.5 + rand() * 4, 126 + row * 7, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawIceSheet(ctx) {
  const { sheetLeft: L, sheetRight: R, sheetTop: T, sheetBottom: B, centreY } = RINK;
  // Boards and advertising hoardings in the sport's own spirit.
  ctx.fillStyle = "#f4f8fb";
  roundedRect(ctx, L - 14, T - 14, R - L + 28, B - T + 28, 16);
  ctx.fill();
  const ice = ctx.createLinearGradient(L, T, R, B);
  ice.addColorStop(0, "#eef7fc");
  ice.addColorStop(0.45, "#d9edf8");
  ice.addColorStop(1, "#c4e2f2");
  ctx.fillStyle = ice;
  ctx.fillRect(L, T, R - L, B - T);
  // Pebbled ice texture and old skate scratches.
  for (const dot of PEBBLE) {
    ctx.fillStyle = `rgba(255,255,255,${dot.a})`;
    ctx.beginPath(); ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(120,170,205,0.28)";
  ctx.lineWidth = 1;
  for (const s of SCRATCHES) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.quadraticCurveTo(s.x + s.len / 2, s.y + s.bend, s.x + s.len, s.y);
    ctx.stroke();
  }
  // Mown-ice stripes, a centre-ice crest and aurora ribbons frozen in.
  for (let i = 0; i < 12; i++) {
    if (i % 2) continue;
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.fillRect(L + i * ((R - L) / 12), T, (R - L) / 12, B - T);
  }
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = "#1d9e75";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(L + 30, T + 66);
  ctx.bezierCurveTo(360, T + 6, 620, T + 110, 860, T + 34);
  ctx.stroke();
  ctx.strokeStyle = "#7a4fd0";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(L + 30, T + 92);
  ctx.bezierCurveTo(380, T + 30, 640, T + 132, 880, T + 58);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = "#0d3d6e";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(560, centreY, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(560, centreY, 58, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#0d3d6e";
  ctx.font = "900 25px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("NORTHLIGHT", 560, centreY - 2);
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.fillText("A R E N A", 560, centreY + 24);
  ctx.restore();
  // Sheet markings: centre line, hog line, tee line, back line, hacks.
  ctx.strokeStyle = "rgba(20,90,150,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(L, centreY); ctx.lineTo(R, centreY); ctx.stroke();
  const line = (x, colour, width) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(x, T); ctx.lineTo(x, B); ctx.stroke();
  };
  line(RINK.hogLineX, "#d23b2a", 5);
  line(RINK.teeX, "rgba(20,90,150,0.65)", 3);
  line(RINK.backLineX, "#d23b2a", 4);
  ctx.fillStyle = "#33475e";
  ctx.font = "800 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HOG LINE", RINK.hogLineX, T + 18);
  ctx.fillText("BACK LINE", RINK.backLineX, T + 18);
  ctx.fillText("FREE GUARD ZONE", (RINK.hogLineX + RINK.teeX - 148) / 2, B - 14);
  // Hacks at the delivery end.
  for (const dy of [-26, 26]) {
    ctx.fillStyle = "#22384f";
    roundedRect(ctx, RINK.hackX - 34, centreY + dy - 7, 30, 14, 5);
    ctx.fill();
  }
  ctx.fillStyle = "#33475e";
  ctx.fillText("HACK", RINK.hackX - 20, centreY + 62);
}

export function drawHouse(ctx) {
  const { teeX, centreY } = RINK;
  const ring = (radius, colour) => {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(teeX, centreY, radius, 0, Math.PI * 2); ctx.fill();
  };
  ring(RINK.houseOuter, "#1463b8");
  ring(RINK.houseMiddle, "#f7fbfd");
  ring(RINK.houseInner, "#d23b2a");
  ring(RINK.button, "#f7fbfd");
  ctx.strokeStyle = "rgba(10,50,90,0.5)";
  ctx.lineWidth = 2;
  for (const r of [RINK.houseOuter, RINK.houseMiddle, RINK.houseInner, RINK.button]) {
    ctx.beginPath(); ctx.arc(teeX, centreY, r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = "#0d3d6e";
  ctx.beginPath(); ctx.arc(teeX, centreY, 4, 0, Math.PI * 2); ctx.fill();
  ctx.font = "800 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  ctx.fillText("12 FT", teeX, centreY - RINK.houseOuter + 20);
  ctx.fillStyle = "#33475e";
  ctx.fillText("THE HOUSE", teeX, centreY + RINK.houseOuter + 24);
}

export function drawBrushTrail(ctx, state) {
  if (!state.brushTrail.length) return;
  ctx.save();
  ctx.lineCap = "round";
  for (let i = 1; i < state.brushTrail.length; i++) {
    const a = state.brushTrail[i - 1];
    const b = state.brushTrail[i];
    // Two glossy swept lanes, the visible brush trail on the ice.
    for (const offset of [-9, 9]) {
      ctx.strokeStyle = `rgba(255,255,255,${0.75 * b.life})`;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + offset);
      ctx.lineTo(b.x, b.y + offset);
      ctx.stroke();
      ctx.strokeStyle = `rgba(70,160,220,${0.45 * b.life})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + offset);
      ctx.lineTo(b.x, b.y + offset);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawStone(ctx, stone, options = {}) {
  const team = TEAMS[stone.team];
  const r = RINK.stoneRadius;
  ctx.save();
  ctx.translate(stone.x, stone.y);
  // Contact shadow and polished granite body.
  ctx.fillStyle = "rgba(20,60,95,0.30)";
  ctx.beginPath(); ctx.ellipse(3, 6, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, r + 2);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.55, "#d7dee5");
  body.addColorStop(1, "#8d9aa6");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#5c6b78";
  ctx.stroke();
  // Team-coloured running band and handle, readable at any size.
  ctx.strokeStyle = team.stone;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, r - 4, 0, Math.PI * 2); ctx.stroke();
  ctx.rotate(stone.angle || 0);
  ctx.fillStyle = team.stoneDark;
  roundedRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.stone;
  roundedRect(ctx, -11, -4.5, 22, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.arc(-6, -8, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (options.shotRock) {
    ctx.save();
    ctx.strokeStyle = "#f5b301";
    ctx.lineWidth = 3.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(stone.x, stone.y, r + 7, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffd34d";
    roundedRect(ctx, stone.x - 42, stone.y - r - 30, 84, 18, 9); ctx.fill();
    ctx.fillStyle = "#4a3200";
    ctx.font = "900 11px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("★ SHOT ROCK", stone.x, stone.y - r - 17);
    ctx.restore();
  }
  if (options.counting) {
    ctx.fillStyle = "#f5b301";
    ctx.beginPath(); ctx.arc(stone.x + r - 2, stone.y - r + 2, 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
  }
}

export function drawSweepers(ctx, state, time) {
  const stone = currentStone(state);
  if (!stone || state.phase !== "sliding") return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 8) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const team = TEAMS[stone.team];
  for (const side of [-1, 1]) {
    const wobble = Math.sin(time * 16 + side * 2) * (state.sweep > 0.05 ? 9 : 3);
    const bx = stone.x + ux * 34 - uy * side * 20;
    const by = stone.y + uy * 34 + ux * side * 20 + wobble * 0.4;
    // Brush head scrubbing the ice just ahead of the stone.
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.atan2(uy, ux));
    ctx.fillStyle = "#243b55";
    roundedRect(ctx, -6, -16, 12, 32, 5); ctx.fill();
    ctx.fillStyle = state.sweep > 0.05 ? "#ffd34d" : "#9fb6c9";
    roundedRect(ctx, 2, -16, 5, 32, 2); ctx.fill();
    ctx.strokeStyle = "#6b4a2a";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-44, side * 16); ctx.stroke();
    ctx.restore();
    // Sweeper's mitten and shoulder, top-down.
    const px = stone.x - ux * 6 - uy * side * 44;
    const py = stone.y - uy * 6 + ux * side * 44;
    ctx.fillStyle = team.stone;
    ctx.beginPath(); ctx.arc(px, py, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2c49b";
    ctx.beginPath(); ctx.arc(px + ux * 8, py + uy * 8, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = team.stoneDark;
    ctx.beginPath(); ctx.arc(px + ux * 8, py + uy * 8 - 2, 7, Math.PI, Math.PI * 2); ctx.fill();
  }
  if (state.sweep > 0.05) {
    ctx.fillStyle = "#0b5f8a";
    ctx.font = "900 17px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("SWEEP! SWEEP!", stone.x, stone.y - 52);
  }
}

export function drawAimPreview(ctx, state, preview) {
  if (state.phase !== "aim" || !preview) return;
  ctx.save();
  ctx.fillStyle = "rgba(13,61,110,0.9)";
  preview.path.forEach((point, i) => {
    if (i % 2) return;
    const radius = 3.6 - Math.min(1.6, i * 0.03);
    ctx.beginPath(); ctx.arc(point.x, point.y, radius, 0, Math.PI * 2); ctx.fill();
  });
  const rest = preview.path[preview.path.length - 1];
  ctx.strokeStyle = TEAMS[state.turnTeam].stone;
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath(); ctx.arc(rest.x, rest.y, RINK.stoneRadius, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#0d3d6e";
  ctx.font = "900 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PREDICTED REST", rest.x, rest.y + RINK.stoneRadius + 24);
  ctx.restore();
}

export function drawScoreboard(ctx, state) {
  // Title block, left.
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 34px 'Trebuchet MS', sans-serif";
  ctx.fillText("NORTHLIGHT SHEET", 28, 44);
  ctx.fillStyle = "#9fd3f5";
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.fillText("CHAMPIONSHIP CURLING  •  EMBER v GLACIER", 30, 68);
  // Team score chips with hammer and stones remaining.
  TEAMS.forEach((team, i) => {
    const x = 470 + i * 238;
    ctx.fillStyle = team.stoneDark;
    roundedRect(ctx, x, 16, 224, 62, 12); ctx.fill();
    ctx.fillStyle = team.stone;
    roundedRect(ctx, x, 16, 224, 10, 5); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 21px 'Trebuchet MS', sans-serif";
    ctx.fillText(team.name, x + 14, 50);
    ctx.font = "700 12px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = "#cfe8fa";
    ctx.fillText(team.skip, x + 14, 68);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 38px 'Trebuchet MS', sans-serif";
    ctx.fillText(String(state.scores[i]), x + 210, 70);
    ctx.textAlign = "left";
    if (state.hammer === i) {
      ctx.fillStyle = "#ffd34d";
      roundedRect(ctx, x + 132, 30, 82, 18, 9); ctx.fill();
      ctx.fillStyle = "#4a3200";
      ctx.font = "900 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🔨 HAMMER", x + 173, 43);
      ctx.textAlign = "left";
    }
    // Stones remaining as little granite pips.
    const left = stonesRemaining(state, i);
    for (let s = 0; s < state.stonesPerTeam; s++) {
      ctx.fillStyle = s < left ? team.stoneLight : "rgba(255,255,255,0.22)";
      ctx.beginPath(); ctx.arc(x + 126 + s * 11, 68, 4, 0, Math.PI * 2); ctx.fill();
    }
  });
  // End indicator, right.
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px 'Trebuchet MS', sans-serif";
  ctx.fillText(`END ${state.end} / ${state.totalEnds}`, 1252, 46);
  const live = liveScorePreview(state);
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffd34d";
  ctx.fillText(live.team >= 0
    ? `LYING ${live.points} — ${TEAMS[live.team].name}`
    : "HOUSE EMPTY", 1252, 70);
  ctx.textAlign = "left";
  // End-by-end strip.
  ctx.font = "800 13px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#9fd3f5";
  ctx.fillText("ENDS", 30, 104);
  for (let e = 0; e < Math.max(state.totalEnds, state.endScores.length); e++) {
    const x = 84 + e * 52;
    ctx.fillStyle = e + 1 === state.end ? "#ffd34d" : "rgba(255,255,255,0.14)";
    roundedRect(ctx, x, 88, 46, 24, 6); ctx.fill();
    ctx.fillStyle = e + 1 === state.end ? "#26303a" : "#ffffff";
    ctx.textAlign = "center";
    const row = state.endScores[e];
    ctx.fillText(row ? `${e + 1}: ${row[0]}–${row[1]}` : `${e + 1}`, x + 23, 105);
    ctx.textAlign = "left";
  }
  ctx.fillStyle = "#cfe8fa";
  ctx.font = "700 13px 'Trebuchet MS', sans-serif";
  ctx.fillText(state.commentary, 560, 104);
}

export function drawCallBanner(ctx, state) {
  if (!state.lastCallBanner) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "900 24px 'Trebuchet MS', sans-serif";
  const w = ctx.measureText(state.lastCallBanner).width + 56;
  ctx.fillStyle = "rgba(8,32,58,0.88)";
  roundedRect(ctx, VIEW.width / 2 - w / 2, 146, w, 40, 20); ctx.fill();
  ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`📣 ${state.lastCallBanner}`, VIEW.width / 2, 175);
  ctx.restore();
}

export function drawControlDeck(ctx, state, ui) {
  const y = 634;
  ctx.fillStyle = "rgba(10,32,58,0.92)";
  roundedRect(ctx, 18, y, VIEW.width - 36, 74, 14); ctx.fill();
  // Shot call buttons.
  SHOT_CALLS.forEach((call, i) => {
    drawButton(ctx, ui, `call:${call.id}`, 30 + i * 118, y + 10, 108, 34, call.label, {
      fill: call.colour, active: state.call === call.id, font: 16,
    });
  });
  const call = SHOT_CALLS.find((c) => c.id === state.call);
  ctx.fillStyle = "#cfe8fa";
  ctx.font = "700 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(call ? call.hint : "", 30, y + 64);
  // Curl toggle.
  drawButton(ctx, ui, "curl", 632, y + 10, 128, 34,
    state.curl > 0 ? "↷ IN-TURN" : "↶ OUT-TURN", { fill: "#33506e", font: 15 });
  // Weight meter with named zones.
  const mx = 776; const mw = 252;
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 13px 'Trebuchet MS', sans-serif";
  ctx.fillText(`WEIGHT — ${weightLabel(state.weight)}`, mx, y + 16);
  const grad = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  grad.addColorStop(0, "#57b7e8"); grad.addColorStop(0.45, "#3fae6a");
  grad.addColorStop(0.75, "#f0a832"); grad.addColorStop(1, "#d23b2a");
  ctx.fillStyle = grad;
  roundedRect(ctx, mx, y + 34, mw, 14, 7); ctx.fill();
  const fraction = (state.weight - 142) / (392 - 142);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(mx + fraction * mw, y + 50);
  ctx.lineTo(mx + fraction * mw - 7, y + 58);
  ctx.lineTo(mx + fraction * mw + 7, y + 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#9fd3f5";
  ctx.font = "700 11px 'Trebuchet MS', sans-serif";
  ctx.fillText("GUARD", mx, y + 68);
  ctx.fillText("DRAW", mx + 92, y + 68);
  ctx.fillText("TAKEOUT", mx + 178, y + 68);
  ui.buttons.push({ id: "weight", x: mx, y: y + 28, w: mw, h: 28 });
  // Deliver / sweep button, the big one.
  const sliding = state.phase === "sliding";
  drawButton(ctx, ui, "deliver", 1048, y + 8, 196, 52,
    sliding ? "🧹 HOLD: SWEEP!" : state.phase === "aim" ? "▶ DELIVER" : "…",
    { fill: sliding ? "#0b7a55" : "#d23b2a", font: 21 });
  // Sweep heat.
  if (sliding) {
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    roundedRect(ctx, 632, y + 52, 128, 10, 5); ctx.fill();
    ctx.fillStyle = "#ffd34d";
    roundedRect(ctx, 632, y + 52, 128 * Math.min(1, state.sweepHeat), 10, 5); ctx.fill();
  }
}

export function drawTopButtons(ctx, state, ui) {
  drawButton(ctx, ui, "menu", 1052, 86, 84, 30, "☰ MENU", { fill: "#1b4066", font: 14 });
  drawButton(ctx, ui, "help", 1144, 86, 52, 30, "?", { fill: "#1b4066", font: 16 });
  drawButton(ctx, ui, "mute", 1204, 86, 52, 30, ui.muted ? "🔇" : "🔊", { fill: "#1b4066", font: 15 });
}

export function drawMenuOverlay(ctx, state, ui) {
  ctx.fillStyle = "rgba(4,14,28,0.78)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "#0d2c52";
  roundedRect(ctx, 340, 92, 600, 536, 22); ctx.fill();
  ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 40px 'Trebuchet MS', sans-serif";
  ctx.fillText("NORTHLIGHT SHEET", 640, 152);
  ctx.fillStyle = "#9fd3f5";
  ctx.font = "800 16px 'Trebuchet MS', sans-serif";
  ctx.fillText("Draw, guard, freeze and take out — eight stones, one hammer.", 640, 182);
  drawButton(ctx, ui, "mode:ai", 430, 210, 190, 46, "▶ VS GLACIER AI", {
    fill: "#d23b2a", active: state.mode === "ai", font: 17,
  });
  drawButton(ctx, ui, "mode:hotseat", 640, 210, 190, 46, "👥 2 PLAYERS", {
    fill: "#1463b8", active: state.mode === "hotseat", font: 17,
  });
  DIFFICULTIES.forEach((d, i) => {
    drawButton(ctx, ui, `difficulty:${i}`, 430 + i * 140, 276, 130, 38, d.label, {
      fill: "#33506e", active: state.difficulty === i, font: 14,
    });
  });
  [4, 6, 8, 10].forEach((ends, i) => {
    drawButton(ctx, ui, `ends:${ends}`, 430 + i * 108, 332, 98, 38, `${ends} ENDS`, {
      fill: "#33506e", active: state.totalEnds === ends, font: 15,
    });
  });
  drawButton(ctx, ui, "new-match", 490, 396, 300, 56, "🥌 NEW MATCH", { fill: "#0b7a55", font: 22 });
  drawButton(ctx, ui, "resume", 490, 466, 300, 44, "RESUME", { fill: "#1b4066", font: 17 });
  ctx.fillStyle = "#cfe8fa";
  ctx.font = "700 14px 'Trebuchet MS', sans-serif";
  ctx.fillText("Mouse aims • W/S weight • Q/E curl • Space delivers, hold to sweep", 640, 552);
  ctx.fillText("Free-guard zone and hog line enforced • blank end keeps hammer", 640, 578);
  ctx.textAlign = "left";
}

export function drawHelpOverlay(ctx, ui) {
  ctx.fillStyle = "rgba(4,14,28,0.8)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "#0d2c52";
  roundedRect(ctx, 300, 78, 680, 564, 22); ctx.fill();
  ctx.strokeStyle = "#9fd3f5"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 32px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("HOW TO PLAY", 640, 130);
  const lines = [
    "🎯 AIM — move the mouse; the dotted line is the true curl path.",
    "⚖️ WEIGHT — W/S or the meter: guard, draw, hit-and-roll, peel.",
    "↷ CURL — Q/E picks in-turn or out-turn; stones break late.",
    "🥌 DELIVER — Space or the red button. Then HOLD to sweep:",
    "     sweeping stretches the stone and holds it straighter.",
    "🧹 Watch the brush trail: swept ice is faster, glossier ice.",
    "🔨 HAMMER — last stone of the end; score and you give it up,",
    "     blank the end and you keep it. Tied after 8? Extra end.",
    "🛡️ FREE GUARD — first four stones: opponent guards are safe.",
    "📏 SCORING — closest stone counts; every stone inside the",
    "     opponent's best counts too. Gold ring = shot rock.",
    "⌨️ P pause • M mute • H help • R restart end position",
  ];
  ctx.textAlign = "left";
  ctx.font = "700 18px 'Trebuchet MS', sans-serif";
  lines.forEach((line, i) => ctx.fillText(line, 356, 178 + i * 34));
  drawButton(ctx, ui, "close-help", 540, 566, 200, 46, "CLOSE", { fill: "#d23b2a", font: 18 });
}

export function drawSummaryOverlay(ctx, state, ui) {
  const match = state.phase === "matchSummary";
  ctx.fillStyle = "rgba(4,14,28,0.62)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "#0d2c52";
  roundedRect(ctx, 370, 150, 540, 420, 22); ctx.fill();
  ctx.strokeStyle = "#ffd34d"; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 36px 'Trebuchet MS', sans-serif";
  if (match) {
    ctx.fillText(`🏆 ${TEAMS[state.winner].name} WIN`, 640, 218);
    ctx.font = "900 64px 'Trebuchet MS', sans-serif";
    ctx.fillText(`${state.scores[0]} — ${state.scores[1]}`, 640, 296);
    ctx.font = "800 17px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = "#9fd3f5";
    ctx.fillText("The Northlight trophy stays on the sheet tonight.", 640, 340);
    drawButton(ctx, ui, "new-match", 490, 386, 300, 56, "🥌 REMATCH", { fill: "#0b7a55", font: 21 });
  } else {
    const result = state.lastEndResult || scoreEnd(state.stones);
    ctx.fillText(result.team >= 0
      ? `${TEAMS[result.team].name} SCORE ${result.points}` : "BLANK END", 640, 218);
    ctx.font = "900 56px 'Trebuchet MS', sans-serif";
    ctx.fillText(`${state.scores[0]} — ${state.scores[1]}`, 640, 292);
    ctx.font = "800 17px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = "#9fd3f5";
    ctx.fillText(`After end ${state.end} • hammer to ${TEAMS[state.hammer].name}`, 640, 336);
    ctx.fillText(state.commentary, 640, 366);
    drawButton(ctx, ui, "next-end", 470, 404, 340, 56,
      state.end >= state.totalEnds ? "▶ EXTRA END" : `▶ END ${state.end + 1}`,
      { fill: "#0b7a55", font: 21 });
  }
  ctx.textAlign = "left";
}

export function drawPausedOverlay(ctx) {
  ctx.fillStyle = "rgba(4,14,28,0.55)";
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 52px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("⏸ PAUSED", 640, 370);
  ctx.textAlign = "left";
}

// One full frame. ui carries buttons, preview path, mute and time.
export function renderFrame(ctx, state, ui) {
  ui.buttons = [];
  drawArenaBackdrop(ctx);
  drawScoreboard(ctx, state);
  drawIceSheet(ctx);
  drawHouse(ctx);
  drawBrushTrail(ctx, state);
  drawAimPreview(ctx, state, ui.preview);
  const counting = new Set(scoreEnd(state.stones).counting);
  const shotId = shotRockId(state.stones);
  const sorted = [...state.stones].filter((s) => !s.removed)
    .sort((a, b) => a.y - b.y);
  for (const stone of sorted) {
    drawStone(ctx, stone, {
      shotRock: stone.id === shotId,
      counting: counting.has(stone.id),
    });
  }
  drawSweepers(ctx, state, ui.time);
  drawCallBanner(ctx, state);
  drawControlDeck(ctx, state, ui);
  drawTopButtons(ctx, state, ui);
  if (state.phase === "endSummary" || state.phase === "matchSummary") {
    drawSummaryOverlay(ctx, state, ui);
  }
  if (ui.menuOpen) drawMenuOverlay(ctx, state, ui);
  if (state.showHelp) drawHelpOverlay(ctx, ui);
  if (state.paused && !ui.menuOpen && !state.showHelp) drawPausedOverlay(ctx);
}
