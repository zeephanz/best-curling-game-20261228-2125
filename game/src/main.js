// Aurora Sheet Curling: match flow, input, sweeping, ends, hammer and scoring.
import { DIFFICULTY, HACK, HOUSE, LINES, SHOT_CALLS, TEAMS, clamp } from './config.js';
import { inFreeGuardZone, isMoving, launch, makeStone, scoreEnd, shotRock, simulateShot, speedOf, stepStones } from './physics.js';
import { describeCall, planAiShot } from './ai.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';

const $ = (id) => document.getElementById(id);
const STONES_PER_END = 8, TOTAL_ENDS = 6;

class CurlingGame {
  constructor() {
    this.renderer = new Renderer($('game'));
    this.sound = new SoundBank();
    this.difficulty = 'club';
    this.camera = 'sheet';
    this.particles = [];
    this.resetMatch();
    this.phase = 'menu';
    this.bindInput();
    this.stageFromQuery();
    this.updateHud();
    requestAnimationFrame((t) => this.loop(t));
  }
  resetMatch() {
    this.end = 1; this.scores = { you: 0, rival: 0 }; this.endScores = [];
    this.hammer = 'you'; this.stats = { takeouts: 0, guards: 0, draws: 0 };
    this.log = [];
    this.startEnd();
  }
  startEnd() {
    this.stones = []; this.thrown = { you: 0, rival: 0 };
    this.turn = this.hammer === 'you' ? 'rival' : 'you'; // non-hammer leads off
    this.aimAngle = 0; this.weight = SHOT_CALLS.draw.speed; this.spin = 1; this.call = 'draw';
    this.sweep = 0; this.sweepHeld = false; this.fastForward = false;
    this.phase = this.turn === 'you' ? 'aim' : 'aiThink';
    this.aiTimer = 0; this.refreshAim();
  }
  get totalThrown() { return this.thrown.you + this.thrown.rival; }
  refreshAim() {
    this.aimSim = simulateShot(this.stones, 'you', this.aimAngle, this.weight, this.spin, 0);
  }
  // ---- input -------------------------------------------------------------
  bindInput() {
    const canvas = $('game');
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      const mx = (e.clientX - r.left) * (1280 / r.width), my = (e.clientY - r.top) * (600 / r.height);
      if (this.phase === 'aim') {
        this.aimAngle = clamp(Math.atan2(my - HACK.y, Math.max(60, mx - HACK.x)), -0.17, 0.17);
        this.refreshAim();
      }
      if (this.phase === 'sliding' && this.lastMouseX !== undefined)
        this.sweep = clamp(this.sweep + Math.abs(e.clientX - this.lastMouseX) / 900, 0, 1);
      this.lastMouseX = e.clientX;
    });
    canvas.addEventListener('mousedown', () => {
      this.sound.ensure();
      if (this.phase === 'aim') this.deliverYou();
      else if (this.phase === 'sliding') this.sweepHeld = true;
    });
    window.addEventListener('mouseup', () => { this.sweepHeld = false; });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (this.phase === 'aim') { this.weight = clamp(this.weight - Math.sign(e.deltaY) * 7, 280, 640); this.refreshAim(); }
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      this.sound.ensure();
      if (k === ' ' && !e.repeat) {
        if (this.phase === 'aim') this.deliverYou();
        else if (this.phase === 'sliding') this.sweepHeld = true;
        else if (this.phase === 'menu') this.beginMatch();
      }
      if (this.phase === 'aim') {
        if (k === 'arrowleft' || k === 'a') this.aimAngle = clamp(this.aimAngle - 0.0035, -0.17, 0.17);
        if (k === 'arrowright' || k === 'd') this.aimAngle = clamp(this.aimAngle + 0.0035, -0.17, 0.17);
        if (k === 'arrowup' || k === 'w') this.weight = clamp(this.weight + 6, 280, 640);
        if (k === 'arrowdown' || k === 's') this.weight = clamp(this.weight - 6, 280, 640);
        if (k === 'q') this.spin = clamp(this.spin - 0.5, -2, 2);
        if (k === 'e') this.spin = clamp(this.spin + 0.5, -2, 2);
        if (k === '1') this.setCall('draw'); if (k === '2') this.setCall('guard');
        if (k === '3') this.setCall('freeze'); if (k === '4') this.setCall('takeout');
        this.refreshAim();
      }
      if (this.phase === 'sliding' && (k === 'arrowleft' || k === 'arrowright'))
        this.sweep = clamp(this.sweep + 0.16, 0, 1);
      if (k === 'z') this.toggleCamera();
      if (k === 'm') this.toggleSound();
      if (k === 'f') { this.fastForward = !this.fastForward; this.hint(this.fastForward ? '⏩ Fast-forward on' : 'Fast-forward off'); }
      if (k === 'p' && (this.phase === 'sliding' || this.phase === 'aim')) {
        this.pausedFrom = this.pausedFrom ? null : this.phase;
        this.hint(this.pausedFrom ? '⏸ Paused — P to resume' : 'Resumed');
      }
      if (k === 'r') { this.resetMatch(); this.phase = 'menu'; $('overlay').hidden = false; $('menu-card').hidden = false; $('end-card').hidden = true; }
      if (k === 'h') { $('overlay').hidden = false; $('menu-card').hidden = false; $('end-card').hidden = true; if (this.phase !== 'menu') this.phase = 'menu'; }
      if (k === 'enter' && this.phase === 'endBanner') this.nextEnd();
      this.updateHud();
    });
    window.addEventListener('keyup', (e) => { if (e.key === ' ') this.sweepHeld = false; });
    document.querySelectorAll('[data-call]').forEach((b) => b.addEventListener('click', () => { this.sound.ensure(); this.setCall(b.dataset.call); }));
    document.querySelectorAll('[data-diff]').forEach((b) => b.addEventListener('click', () => {
      this.difficulty = b.dataset.diff;
      document.querySelectorAll('[data-diff]').forEach((o) => o.classList.toggle('selected', o === b));
      this.sound.click();
    }));
    $('btn-play').addEventListener('click', () => this.beginMatch());
    $('btn-deliver').addEventListener('click', () => { this.sound.ensure(); if (this.phase === 'aim') this.deliverYou(); });
    $('btn-next-end').addEventListener('click', () => this.nextEnd());
    $('btn-camera').addEventListener('click', () => this.toggleCamera());
    $('btn-sound').addEventListener('click', () => this.toggleSound());
    $('btn-help').addEventListener('click', () => { $('overlay').hidden = false; $('menu-card').hidden = false; $('end-card').hidden = true; this.phase = 'menu'; });
  }
  setCall(call) {
    this.call = call; this.weight = SHOT_CALLS[call].speed;
    document.querySelectorAll('[data-call]').forEach((o) => o.classList.toggle('selected', o.dataset.call === call));
    this.hint(`${SHOT_CALLS[call].label}: ${SHOT_CALLS[call].hint}`);
    this.refreshAim(); this.sound.click();
  }
  toggleCamera() {
    this.camera = this.camera === 'sheet' ? 'house' : 'sheet';
    $('btn-camera').textContent = this.camera === 'house' ? '▦ Sheet' : '⌂ House';
  }
  toggleSound() {
    this.sound.ensure();
    $('btn-sound').textContent = this.sound.toggleMute() ? '♪ Off' : '♪ On';
  }
  beginMatch() {
    this.sound.ensure(); this.resetMatch();
    $('overlay').hidden = true;
    this.banner(`END 1 — ${this.hammer === 'you' ? 'YOU hold the hammer 🔨' : 'Mira holds the hammer 🔨'}`);
    this.sound.score(1);
    this.updateHud();
  }
  // ---- delivery ----------------------------------------------------------
  deliverYou() {
    const stone = makeStone('you', this.thrown.you + 1);
    this.snapshotGuards();
    launch(stone, this.aimAngle, this.weight, this.spin);
    this.stones.push(stone); this.thrown.you++;
    this.currentStone = stone; this.phase = 'sliding'; this.sweep = 0;
    this.banner(describeCall(SHOT_CALLS[this.call].label, 'YOU'));
    this.hint('SWEEP! Hold SPACE / mouse and wiggle — or let it curl.');
    this.sound.deliver(); this.updateHud();
  }
  deliverAi() {
    const plan = planAiShot(this.stones, this.difficulty, this.totalThrown);
    const stone = makeStone('rival', this.thrown.rival + 1);
    this.snapshotGuards();
    launch(stone, plan.angle, plan.speed, plan.spin);
    this.stones.push(stone); this.thrown.rival++;
    this.currentStone = stone; this.phase = 'sliding';
    this.aiSweepPlan = DIFFICULTY[this.difficulty].sweep;
    this.banner(describeCall(plan.call, 'MIRA FROST'));
    this.hint('Mira delivers… watch her sweepers work the line.');
    this.sound.deliver(); this.updateHud();
  }
  snapshotGuards() {
    // Free-guard-zone protection for the first five stones of the end.
    this.guardSnapshot = this.totalThrown < 5
      ? this.stones.filter(inFreeGuardZone).map((s) => ({ stone: s, x: s.x, y: s.y })) : [];
  }
  // ---- simulation --------------------------------------------------------
  loop(now) {
    const dt = Math.min(0.05, (now - (this.lastT || now)) / 1000 || 0.016);
    this.lastT = now;
    if (!this.pausedFrom && !this.frozen) {
      if (this.phase === 'aiThink') {
        this.aiTimer += dt;
        if (this.aiTimer > 1.05) { this.aiTimer = 0; this.deliverAi(); }
      }
      if (this.phase === 'sliding') this.stepSliding(dt * (this.fastForward ? 2.4 : 1));
      this.updateParticles(dt);
      if (this.bannerUntil && now > this.bannerUntil) $('call-banner').hidden = true;
    }
    this.renderer.draw(this);
    this.updateMeters();
    requestAnimationFrame((t) => this.loop(t));
  }
  stepSliding(dt) {
    const stone = this.currentStone;
    if (stone && stone.team === 'you') {
      if (this.sweepHeld) this.sweep = clamp(this.sweep + dt * 2.6, 0, 1);
      this.sweep = clamp(this.sweep - dt * 0.55, 0, 1);
    } else if (stone) {
      // Mira sweeps a draw that looks light, leaves a takeout alone.
      const wants = speedOf(stone) < 300 && stone.x < HOUSE.x - 60 ? this.aiSweepPlan : 0.12;
      this.sweep += clamp(wants - this.sweep, -dt * 2, dt * 2);
    }
    if (this.sweep > 0.25 && Math.random() < this.sweep * 0.5) this.sound.sweepTick();
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    for (let i = 0; i < steps; i++) {
      const events = stepStones(this.stones, dt / steps, this.sweep, []);
      for (const e of events) {
        if (e.type === 'hit') { this.sound.clack(e.power); this.burst((e.a.x + e.b.x) / 2, (e.a.y + e.b.y) / 2, '#dff2ff', 14); }
        if (e.type === 'out') this.burst(e.stone.x, e.stone.y, '#bcd9ee', 8);
      }
    }
    for (const s of this.stones) if (s.active && speedOf(s) > 12) {
      const last = s.trail[s.trail.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 9)
        s.trail.push({ x: s.x, y: s.y, swept: s === stone && this.sweep > 0.22 });
      if (s.trail.length > 130) s.trail.shift();
    }
    if (stone && this.sweep > 0.2 && speedOf(stone) > 20)
      this.burst(stone.x + 26, stone.y + (Math.random() - 0.5) * 44, 'rgba(160,225,255,.9)', 2);
    this.sound.setRumble(stone ? clamp(speedOf(stone) / 620, 0, 1) : 0);
    if (!isMoving(this.stones)) this.settleShot();
  }
  settleShot() {
    this.sound.setRumble(0);
    const stone = this.currentStone;
    let note = '';
    // Hog-line rule: a stone that stops short without touching another is removed.
    if (stone && stone.active && !stone.touched && stone.x < LINES.farHog) {
      stone.active = false; note = 'hog-line violation — stone removed';
    }
    // Free guard zone: early removal of a guard is undone, delivered stone comes off.
    if (this.guardSnapshot?.length && stone) {
      const removed = this.guardSnapshot.find((g) => !g.stone.active);
      if (removed && stone.team !== removed.stone.team) {
        removed.stone.active = true; removed.stone.x = removed.x; removed.stone.y = removed.y;
        removed.stone.vx = removed.stone.vy = 0; stone.active = false;
        note = 'free-guard-zone foul — guard replaced';
      }
    }
    const rock = shotRock(this.stones);
    const who = stone ? TEAMS[stone.team].name : '';
    const outcome = note || (rock && rock === stone ? 'SHOT ROCK! 🎯'
      : rock ? `${TEAMS[rock.team].name} counting` : 'house is empty');
    this.pushLog(`<b>${who}</b> ${outcome}`);
    if (stone?.team === 'you') {
      if (this.call === 'takeout' && stone.touched) this.stats.takeouts++;
      if (this.call === 'guard' && inFreeGuardZone(stone)) this.stats.guards++;
      if (this.call === 'draw' && rock === stone) this.stats.draws++;
    }
    this.sweep = 0; this.currentStone = null;
    if (this.totalThrown >= STONES_PER_END * 2) return this.finishEnd();
    this.turn = this.turn === 'you' ? 'rival' : 'you';
    this.phase = this.turn === 'you' ? 'aim' : 'aiThink';
    this.aiTimer = 0;
    if (this.turn === 'you') { this.hint('Your delivery — aim, set weight & turn, SPACE to throw.'); this.refreshAim(); }
    this.updateHud();
  }
  finishEnd() {
    const sc = scoreEnd(this.stones);
    const row = { you: 0, rival: 0 };
    if (sc.team) { row[sc.team] = sc.points; this.scores[sc.team] += sc.points; }
    this.endScores.push(row);
    const tied = this.scores.you === this.scores.rival;
    const matchOver = this.end >= TOTAL_ENDS && !tied;
    // Hammer passes to the team that did not score; a blank end keeps it.
    if (sc.team) this.hammer = sc.team === 'you' ? 'rival' : 'you';
    this.phase = matchOver ? 'gameOver' : 'endBanner';
    const title = matchOver
      ? (this.scores.you > this.scores.rival ? '🏆 YOU WIN THE AURORA CUP!' : 'Mira Frost takes the cup')
      : sc.team ? `End ${this.end}: ${TEAMS[sc.team].name} score ${sc.points}` : `End ${this.end}: blank — hammer stays`;
    $('end-title').textContent = title;
    $('end-detail').textContent =
      `YOU ${this.scores.you} — ${this.scores.rival} MIRA FROST · 🔨 hammer next: ${TEAMS[this.hammer].name}` +
      (this.end >= TOTAL_ENDS && tied ? ' · tied! Extra end decides it' : '') +
      ` · your takeouts ${this.stats.takeouts}, guards ${this.stats.guards}, shot-rock draws ${this.stats.draws}`;
    $('btn-next-end').textContent = matchOver ? '▶ Play again' : `End ${this.end + 1} →`;
    this.renderScoreTable();
    $('overlay').hidden = false; $('menu-card').hidden = true; $('end-card').hidden = false;
    if (sc.team === 'you' || (matchOver && this.scores.you > this.scores.rival)) this.sound.score(sc.points || 3);
    else this.sound.cheer();
    this.celebrate();
    this.updateHud();
  }
  nextEnd() {
    if (this.phase === 'gameOver') { this.resetMatch(); $('overlay').hidden = true; this.updateHud(); return; }
    this.end++; this.startEnd();
    $('overlay').hidden = true;
    this.banner(`END ${this.end} — 🔨 HAMMER: ${TEAMS[this.hammer].name}`);
    this.updateHud();
  }
  // ---- presentation ------------------------------------------------------
  banner(text) {
    const el = $('call-banner'); el.textContent = text; el.hidden = false;
    this.bannerUntil = performance.now() + 2600;
  }
  hint(text) { $('hint').textContent = text; }
  pushLog(html) {
    this.log.unshift(html); this.log = this.log.slice(0, 4);
    $('shot-log').innerHTML = this.log.map((l) => `<li>${l}</li>`).join('');
  }
  renderScoreTable() {
    const heads = this.endScores.map((_, i) => `<th>${i + 1}</th>`).join('');
    const rowFor = (team) => `<tr><th>${TEAMS[team].name}</th>` +
      this.endScores.map((r) => `<td>${r[team] || '·'}</td>`).join('') +
      `<td class="total">${this.scores[team]}</td></tr>`;
    $('score-table').innerHTML =
      `<tr><th>END</th>${heads}<th>TOTAL</th></tr>${rowFor('you')}${rowFor('rival')}`;
  }
  updateHud() {
    $('score-you').textContent = this.scores.you;
    $('score-rival').textContent = this.scores.rival;
    $('end-label').textContent = `END ${this.end} / ${TOTAL_ENDS}`;
    $('hammer-label').textContent = `🔨 HAMMER: ${TEAMS[this.hammer].name}`;
    $('you-stones').textContent = `${STONES_PER_END - this.thrown.you} stones left`;
    $('rival-stones').textContent = `${STONES_PER_END - this.thrown.rival} stones left`;
    $('turn-label').textContent = this.phase === 'menu' ? 'Take the ice'
      : this.turn === 'you' ? '● Your delivery' : '● Mira to deliver';
    $('btn-deliver').disabled = this.phase !== 'aim';
  }
  updateMeters() {
    $('weight-fill').style.width = `${((this.weight - 280) / 360) * 100}%`;
    $('weight-val').textContent = Math.round(this.weight);
    const spinPct = Math.abs(this.spin) / 2 * 50;
    $('spin-fill').style.width = `${spinPct}%`;
    $('spin-fill').style.marginLeft = this.spin < 0 ? `${50 - spinPct}%` : '50%';
    $('spin-val').textContent = this.spin === 0 ? 'no turn' : this.spin > 0 ? `in-turn ${'→'.repeat(Math.ceil(this.spin))}` : `out-turn ${'←'.repeat(Math.ceil(-this.spin))}`;
    $('sweep-fill').style.width = `${this.sweep * 100}%`;
    $('sweep-val').textContent = `${Math.round(this.sweep * 100)}%`;
  }
  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) this.particles.push({
      x, y, vx: (Math.random() - 0.5) * 130, vy: (Math.random() - 0.5) * 130,
      r: 1.4 + Math.random() * 2.6, life: 0.7 + Math.random() * 0.5, color });
  }
  celebrate() {
    for (let i = 0; i < 130; i++) this.particles.push({
      x: HOUSE.x + (Math.random() - 0.5) * 320, y: HOUSE.y - 130 - Math.random() * 90,
      vx: (Math.random() - 0.5) * 60, vy: 40 + Math.random() * 90, r: 2 + Math.random() * 3,
      life: 1.6 + Math.random(), color: ['#ffd24d', '#7de8dc', '#ff8291', '#ffffff'][i % 4] });
  }
  updateParticles(dt) {
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 26 * dt; p.life -= dt * 0.75; }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
  // Deterministic staged scenes for screenshots: real renders of this same code.
  stageFromQuery() {
    const q = new URLSearchParams(location.search);
    const shot = q.get('shot');
    if (!shot) return;
    const place = (team, order, x, y, angle = 0.6) => {
      const s = makeStone(team, order); s.x = x; s.y = y; s.angle = angle; s.delivered = true; s.touched = true;
      this.stones.push(s); return s;
    };
    this.end = 3; this.scores = { you: 4, rival: 3 }; this.hammer = 'you';
    this.thrown = { you: 5, rival: 6 }; this.turn = 'you';
    $('overlay').hidden = true;
    // A contested house both teams can read at a glance.
    place('rival', 1, 1006, 282, 0.4); place('you', 1, 1024, 314, 1.1);
    place('you', 2, 968, 344, 2.0); place('rival', 2, 1066, 262, 2.6);
    place('rival', 3, 878, 248, 0.9);            // corner guard
    place('you', 3, 902, 388, 1.7);              // corner guard
    place('you', 4, 1096, 348, 0.2); place('rival', 4, 946, 238, 3.0);
    this.pushLog('<b>MIRA FROST</b> YOU counting');
    this.pushLog('<b>YOU</b> SHOT ROCK! 🎯');
    if (shot === 'aim') {
      this.phase = 'aim'; this.call = 'draw'; this.weight = 386; this.spin = 1; this.aimAngle = -0.022;
      this.refreshAim();
      this.banner('END 3 — 🔨 HAMMER: YOU · draw for two?');
      this.hint('DRAW: curl it into the house and sit shot rock.');
    } else if (shot === 'slide') {
      this.phase = 'sliding'; this.sweep = 0.92;
      const s = makeStone('you', 6); s.x = 664; s.y = 338; s.vx = 268; s.vy = -26; s.spin = 1; s.angle = 2.2;
      s.delivered = true;
      for (let i = 0; i <= 34; i++) {
        const t = i / 34;
        s.trail.push({ x: 196 + t * 452, y: 300 + Math.sin(t * 2.4) * 26 + t * 38, swept: t > 0.34 });
      }
      this.stones.push(s); this.currentStone = s;
      this.banner('YOU call the DRAW — sweepers on it! 🧹');
      this.hint('SWEEP! Hold SPACE + wiggle — sweeping runs it farther & straighter.');
      if (q.get('freeze')) this.frozen = true;
    } else if (shot === 'house') {
      this.phase = 'aim'; this.camera = 'house'; this.weight = 548; this.call = 'takeout';
      document.querySelectorAll('[data-call]').forEach((o) => o.classList.toggle('selected', o.dataset.call === 'takeout'));
      this.aimAngle = -0.01; this.refreshAim();
      this.banner('TAKEOUT called — remove shot rock, roll out');
      this.hint('TAKEOUT: hit weight — remove the shot stone, roll to safety.');
    } else if (shot === 'score') {
      this.endScores = [{ you: 2, rival: 0 }, { you: 0, rival: 2 }, { you: 2, rival: 1 }];
      this.phase = 'endBanner';
      $('end-title').textContent = 'End 3: YOU score 2 🎯';
      $('end-detail').textContent = 'YOU 4 — 3 MIRA FROST · 🔨 hammer next: MIRA FROST · your takeouts 3, guards 2, shot-rock draws 4';
      $('btn-next-end').textContent = 'End 4 →';
      this.renderScoreTable();
      $('overlay').hidden = false; $('menu-card').hidden = true; $('end-card').hidden = false;
      this.celebrate();
    }
    this.updateHud();
  }
}
new CurlingGame();
