// Broadcast-style rendering: pebbled ice, painted house, granite stones, brush trail.
import { HACK, HOUSE, LINES, SHEET, STONE_R, TEAMS, VIEW, seededRandom } from './config.js';
import { inHouse, shotRock, speedOf } from './physics.js';

export class Renderer {
  constructor(canvas) {
    this.ctx = canvas.getContext('2d');
    this.ice = this.paintIce();
    this.t = 0;
  }
  paintIce() {
    const c = document.createElement('canvas'); c.width = VIEW.w; c.height = VIEW.h;
    const x = c.getContext('2d'), rnd = seededRandom(20261231);
    // Arena darkness with aurora wash
    const bg = x.createLinearGradient(0, 0, 0, VIEW.h);
    bg.addColorStop(0, '#071426'); bg.addColorStop(0.5, '#0b2138'); bg.addColorStop(1, '#050d1a');
    x.fillStyle = bg; x.fillRect(0, 0, VIEW.w, VIEW.h);
    for (let i = 0; i < 5; i++) {
      const g = x.createRadialGradient(200 + i * 230, 26, 10, 200 + i * 230, 26, 260);
      g.addColorStop(0, ['rgba(64,224,208,.20)', 'rgba(124,93,250,.16)', 'rgba(64,180,255,.18)'][i % 3]);
      g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, VIEW.w, 220);
    }
    // Crowd speckle top and bottom
    for (let i = 0; i < 1500; i++) {
      const top = rnd() < 0.5, cx = rnd() * VIEW.w, cy = top ? rnd() * 42 : VIEW.h - rnd() * 38;
      x.fillStyle = `hsla(${Math.floor(rnd() * 360)},32%,${30 + rnd() * 26}%,.5)`;
      x.fillRect(cx, cy, 2.4, 2.4);
    }
    // Sheet
    const ice = x.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
    ice.addColorStop(0, '#dceef8'); ice.addColorStop(0.45, '#f2f9fd'); ice.addColorStop(1, '#cfe6f4');
    x.save();
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 26; x.shadowOffsetY = 8;
    x.fillStyle = ice; roundRect(x, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16); x.fill();
    x.restore();
    x.save(); roundRect(x, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16); x.clip();
    // Pebbled ice texture
    for (let i = 0; i < 5200; i++) {
      x.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(140,180,210,.28)';
      x.beginPath(); x.arc(SHEET.x + rnd() * SHEET.w, SHEET.y + rnd() * SHEET.h, 0.8 + rnd() * 1.5, 0, 7); x.fill();
    }
    // Skate scratches and old slide paths
    x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1;
    for (let i = 0; i < 90; i++) {
      const sx = SHEET.x + rnd() * SHEET.w, sy = SHEET.y + rnd() * SHEET.h, a = rnd() * 0.5 - 0.25, l = 24 + rnd() * 90;
      x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke();
    }
    // Centre-ice aurora mark and light reflections
    x.save(); x.globalAlpha = 0.16; x.strokeStyle = '#1d5fa8'; x.lineWidth = 5;
    x.beginPath(); x.arc(560, SHEET.cy, 86, 0, 7); x.stroke();
    x.beginPath(); x.arc(560, SHEET.cy, 58, 0, 7); x.stroke(); x.restore();
    x.save(); x.globalAlpha = 0.10; x.fillStyle = '#40e0d0';
    for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(360 + i * 210, 150 + i * 96, 190, 17, -0.24, 0, 7); x.fill(); }
    x.restore();
    // Free-guard-zone tint
    x.fillStyle = 'rgba(245,185,33,.10)';
    x.fillRect(LINES.farHog, SHEET.y + 8, LINES.tee - LINES.farHog, SHEET.h - 16);
    // House rings: 12ft blue, 8ft white, 4ft red, button white
    const ring = (r, col) => { x.fillStyle = col; x.beginPath(); x.arc(HOUSE.x, HOUSE.y, r, 0, 7); x.fill(); };
    ring(HOUSE.r + 5, 'rgba(20,60,110,.35)');
    ring(HOUSE.r, '#1d5fa8'); ring(80, '#f7fbff'); ring(42, '#d7263d'); ring(15, '#ffffff');
    x.strokeStyle = 'rgba(10,40,80,.5)'; x.lineWidth = 1.5;
    for (const r of [HOUSE.r, 80, 42, 15]) { x.beginPath(); x.arc(HOUSE.x, HOUSE.y, r, 0, 7); x.stroke(); }
    // Lines
    const vline = (lx, col, w, dash = []) => {
      x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash);
      x.beginPath(); x.moveTo(lx, SHEET.y + 6); x.lineTo(lx, SHEET.y + SHEET.h - 6); x.stroke(); x.setLineDash([]);
    };
    vline(LINES.nearHog, '#d7263d', 7); vline(LINES.farHog, '#d7263d', 7);
    vline(LINES.tee, 'rgba(20,60,110,.55)', 2); vline(LINES.back, 'rgba(20,60,110,.75)', 3);
    vline(HACK.x, 'rgba(20,60,110,.4)', 2);
    x.strokeStyle = 'rgba(20,60,110,.5)'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(SHEET.x + 8, SHEET.cy); x.lineTo(SHEET.x + SHEET.w - 8, SHEET.cy); x.stroke();
    // Hack
    x.fillStyle = '#24344d'; roundRect(x, HACK.x - 26, HACK.y - 22, 12, 44, 4); x.fill();
    x.fillStyle = '#f5b921'; x.fillRect(HACK.x - 24, HACK.y - 22, 3, 44);
    // Sheet lettering
    x.fillStyle = 'rgba(18,58,102,.55)'; x.font = '800 21px system-ui'; x.textAlign = 'center';
    x.fillText('A U R O R A   S H E E T', 560, SHEET.y + 34);
    x.font = '700 13px system-ui'; x.fillStyle = 'rgba(18,58,102,.65)';
    x.fillText('HOG LINE', LINES.farHog, SHEET.y + 24);
    x.fillText('FREE GUARD ZONE', (LINES.farHog + LINES.tee) / 2, SHEET.y + SHEET.h - 16);
    x.fillText('TEE', LINES.tee, SHEET.y + 24);
    x.restore();
    x.strokeStyle = 'rgba(160,210,245,.8)'; x.lineWidth = 2;
    roundRect(x, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 16); x.stroke();
    return c;
  }
  draw(state) {
    const x = this.ctx; this.t += 1 / 60;
    x.clearRect(0, 0, VIEW.w, VIEW.h);
    x.save();
    if (state.camera === 'house') { // house-cam zoom
      x.translate(VIEW.w / 2, VIEW.h / 2); x.scale(2.05, 2.05); x.translate(-HOUSE.x, -HOUSE.y);
    }
    x.drawImage(this.ice, 0, 0);
    this.drawTrails(x, state);
    if (state.phase === 'aim') this.drawAim(x, state);
    const stones = [...state.stones].filter((s) => s.active).sort((a, b) => a.y - b.y);
    for (const s of stones) this.drawStone(x, s, state);
    const moving = state.stones.find((s) => s.active && s.delivered && speedOf(s) > 7);
    if (moving && state.phase === 'sliding') this.drawSweepers(x, moving, state);
    if (state.particles) this.drawParticles(x, state.particles);
    x.restore();
    if (state.camera === 'house') this.banner(x, 'HOUSE CAM — who is counting?', '#7de8dc');
    const rock = shotRock(state.stones);
    if (rock && state.phase !== 'menu') {
      const t = TEAMS[rock.team];
      x.save(); x.font = '800 15px system-ui'; x.textAlign = 'right';
      x.fillStyle = 'rgba(5,15,30,.72)'; roundRect(x, VIEW.w - 342, 12, 330, 30, 8); x.fill();
      x.fillStyle = t.light;
      x.fillText(`● SHOT ROCK: ${t.name}  (${Math.round(Math.hypot(rock.x - HOUSE.x, rock.y - HOUSE.y))} from button)`, VIEW.w - 24, 33);
      x.restore();
    }
  }
  drawTrails(x, state) {
    // Frosty slide trails + the vivid brush trail left by sweeping.
    for (const s of state.stones) {
      if (s.trail.length < 2) continue;
      x.save(); x.lineCap = 'round';
      for (let i = 1; i < s.trail.length; i++) {
        const p = s.trail[i], q = s.trail[i - 1], a = i / s.trail.length;
        x.strokeStyle = p.swept ? `rgba(40,170,240,${0.16 + a * 0.62})` : `rgba(255,255,255,${a * 0.55})`;
        x.lineWidth = p.swept ? 24 : 7;
        x.beginPath(); x.moveTo(q.x, q.y); x.lineTo(p.x, p.y); x.stroke();
      }
      x.restore();
    }
  }
  drawAim(x, state) {
    const sim = state.aimSim;
    if (!sim) return;
    x.save();
    // Curling dotted predicted path
    sim.path.forEach((p, i) => {
      const a = 0.25 + 0.75 * (i / sim.path.length);
      x.fillStyle = `rgba(230,59,78,${a})`;
      x.beginPath(); x.arc(p.x, p.y, 4.6, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.85)';
      x.beginPath(); x.arc(p.x, p.y, 1.5, 0, 7); x.fill();
    });
    // Predicted resting stone (ghost)
    x.strokeStyle = '#e63b4e'; x.lineWidth = 2.5; x.setLineDash([6, 5]);
    x.beginPath(); x.arc(sim.end.x, sim.end.y, STONE_R, 0, 7); x.stroke(); x.setLineDash([]);
    x.fillStyle = 'rgba(230,59,78,.16)';
    x.beginPath(); x.arc(sim.end.x, sim.end.y, STONE_R, 0, 7); x.fill();
    if (sim.hitAt) {
      x.strokeStyle = '#f5b921'; x.lineWidth = 3;
      x.beginPath(); x.arc(sim.hitAt.x, sim.hitAt.y, STONE_R + 5 + Math.sin(this.t * 6) * 2, 0, 7); x.stroke();
      x.fillStyle = '#7a5200'; x.font = '900 14px system-ui'; x.textAlign = 'center';
      x.fillText('CONTACT', sim.hitAt.x, sim.hitAt.y - STONE_R - 12);
    }
    // Stone in the hack, handle turned by chosen spin
    this.drawStone(x, { x: HACK.x, y: HACK.y, team: 'you', angle: state.spin * 0.7, active: true, fade: 1 }, state, true);
    x.restore();
  }
  drawStone(x, s, state, ghost = false) {
    const t = TEAMS[s.team];
    x.save(); x.globalAlpha = s.fade ?? 1;
    x.fillStyle = 'rgba(10,30,60,.34)';
    x.beginPath(); x.ellipse(s.x + 4, s.y + 7, STONE_R + 2, STONE_R * 0.72, 0, 0, 7); x.fill();
    const g = x.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
    g.addColorStop(0, '#8d99a8'); g.addColorStop(0.55, '#59636f'); g.addColorStop(1, '#2e353e');
    x.fillStyle = g; x.beginPath(); x.arc(s.x, s.y, STONE_R, 0, 7); x.fill();
    // Granite speckle
    const rnd = seededRandom(s.order * 7919 + (s.team === 'you' ? 13 : 977));
    x.fillStyle = 'rgba(230,238,246,.5)';
    for (let i = 0; i < 22; i++) {
      const a = rnd() * 6.28, r = rnd() * (STONE_R - 4);
      x.fillRect(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.6, 1.6);
    }
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.4;
    x.beginPath(); x.arc(s.x, s.y, STONE_R - 1, Math.PI * 1.05, Math.PI * 1.65); x.stroke();
    // Coloured top + handle showing rotation
    x.fillStyle = t.color; x.beginPath(); x.arc(s.x, s.y, 10.5, 0, 7); x.fill();
    x.strokeStyle = t.dark; x.lineWidth = 2; x.stroke();
    x.save(); x.translate(s.x, s.y); x.rotate(s.angle || 0);
    x.fillStyle = t.dark; roundRect(x, -9, -3, 18, 6, 3); x.fill();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.fillRect(5, -2, 3.5, 4);
    x.restore();
    if (inHouse(s) && shotRock(state.stones) === s) {
      x.strokeStyle = `rgba(255,215,64,${0.65 + Math.sin(this.t * 5) * 0.3})`; x.lineWidth = 3;
      x.beginPath(); x.arc(s.x, s.y, STONE_R + 5, 0, 7); x.stroke();
    }
    x.restore();
  }
  drawSweepers(x, stone, state) {
    // Two sweepers flanking the stone, brooms scrubbing the ice just ahead of it.
    const sp = speedOf(stone) || 1, ux = stone.vx / sp, uy = stone.vy / sp;
    const px = -uy, py = ux, team = TEAMS[stone.team];
    for (const side of [-1, 1]) {
      const wig = Math.sin(this.t * (13 + state.sweep * 24) + side * 2.1) * (4 + state.sweep * 10);
      const bx = stone.x + ux * 40 + px * (side * 13 + wig);
      const by = stone.y + uy * 40 + py * (side * 13 + wig);
      const fx = stone.x + ux * 6 + px * side * 52, fy = stone.y + uy * 6 + py * side * 52;
      x.save(); x.lineCap = 'round';
      // Frost spray off the brush
      x.fillStyle = 'rgba(200,238,255,.85)';
      for (let i = 0; i < 7; i++) {
        x.beginPath();
        x.arc(bx + (Math.sin(i * 7.3 + this.t * 9) * 14), by + (Math.cos(i * 5.1 + this.t * 8) * 10), 1.8, 0, 7);
        x.fill();
      }
      // Broom handle from hands to brush head
      x.strokeStyle = '#5a3d22'; x.lineWidth = 4.5;
      x.beginPath(); x.moveTo(fx, fy - 8); x.lineTo(bx, by); x.stroke();
      // Brush head across the line of travel, bristles trailing
      x.save(); x.translate(bx, by); x.rotate(Math.atan2(uy, ux));
      x.fillStyle = team.color; roundRect(x, -6, -19, 12, 38, 5); x.fill();
      x.strokeStyle = team.dark; x.lineWidth = 1.6; x.stroke();
      x.strokeStyle = 'rgba(255,244,205,.95)'; x.lineWidth = 1.7;
      for (let i = -16; i <= 16; i += 4) { x.beginPath(); x.moveTo(-6, i); x.lineTo(-14, i + wig * 0.2); x.stroke(); }
      x.restore();
      // Sweeper figure: legs striding, team jacket, cap
      x.fillStyle = 'rgba(10,30,60,.32)'; x.beginPath(); x.ellipse(fx, fy + 20, 13, 5, 0, 0, 7); x.fill();
      const stride = Math.sin(this.t * 11 + side) * 7;
      x.strokeStyle = '#16283f'; x.lineWidth = 5.5;
      x.beginPath(); x.moveTo(fx, fy + 6); x.lineTo(fx - 6 + stride, fy + 20);
      x.moveTo(fx, fy + 6); x.lineTo(fx + 7 - stride, fy + 19); x.stroke();
      x.fillStyle = team.color; roundRect(x, fx - 9, fy - 16, 18, 24, 7); x.fill();
      x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(fx - 9, fy - 3, 18, 3.5);
      x.strokeStyle = team.dark; x.lineWidth = 4.5;
      x.beginPath(); x.moveTo(fx + 4, fy - 10); x.lineTo(fx + (bx - fx) * 0.42, fy - 8 + (by - fy) * 0.42); x.stroke();
      x.fillStyle = '#f2c49b'; x.beginPath(); x.arc(fx, fy - 24, 7.5, 0, 7); x.fill();
      x.fillStyle = team.dark; x.beginPath(); x.arc(fx, fy - 27, 8, Math.PI, 0); x.fill();
      x.fillRect(fx + 2, fy - 29, 10, 3);
      x.restore();
    }
    if (state.sweep > 0.08) {
      x.save(); x.font = '900 16px system-ui'; x.textAlign = 'center';
      x.fillStyle = 'rgba(5,15,30,.7)'; roundRect(x, stone.x - 66, stone.y - 78, 132, 27, 8); x.fill();
      x.fillStyle = '#8be9ff'; x.fillText(`SWEEPING ${Math.round(state.sweep * 100)}%`, stone.x, stone.y - 59);
      x.restore();
    }
  }
  drawParticles(x, particles) {
    for (const p of particles) {
      x.save(); x.globalAlpha = Math.max(0, p.life);
      x.fillStyle = p.color; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); x.restore();
    }
  }
  banner(x, text, color = '#fff') {
    x.save(); x.font = '900 19px system-ui'; x.textAlign = 'left';
    x.fillStyle = 'rgba(5,15,30,.72)'; roundRect(x, 14, 12, x.measureText(text).width + 30, 34, 9); x.fill();
    x.fillStyle = color; x.fillText(text, 29, 35); x.restore();
  }
}
export function roundRect(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath();
}
