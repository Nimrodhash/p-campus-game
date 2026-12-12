// מנוע המשחק: מצב, תנועה, התנגשויות, ניקוד וציור.
// בלי תלות ב-DOM מלבד ה-canvas. התקשורת עם הממשק היא דרך hooks.

import {
  T, COLS, START_ROW, START_COL, MAX_FINES, W, H, mapForRound, MAPS,
  PLAYER_COLOR, CAR_COLORS, CAR_TYPES,
  lerp, rand, pick, rowY, activeLanes, roundTime, freeStallCount, trafficSpeedFactor,
  carsPerLane, hitScale, freeHits, stealPlan, coffeeCount, COFFEE_SECONDS, COFFEE_POINTS, roundName,
} from './config.js';
import * as Art from './art.js';
import { sfx, haptic } from './audio.js';
import { joke } from './jokes.js';

const HOP = 0.11; // משך קפיצה בין משבצות (שניות)
const ROAD_LOOP = COLS + 4; // אורך הלולאה של נתיב כביש (במשבצות)
const PATH_LOOP = COLS + 2;
const TRAFFIC_LEN = 104;
const PARKED_LEN = 88;
const PLAYER_LEN = 84;

export class Game {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.map = MAPS[0];
    this.refreshArt();
    this.scale = 1;
    this.state = 'idle';
    this.time = 0;
    this.particles = [];
    this.floaters = [];
    this.shake = 0;
    this.flash = 0;
    this.paused = false;
    this.pickups = [];
    this.hitsLeft = 0;
    this.carSayT = 3;
    this.score = 0;
    this.round = 1;
    this.fines = 0;
    this.timeLeft = 0;
    this.roundTotal = 0;
    this.lanes = [];
    this.laneByRow = {};
    this.stalls = [];
    this.player = this.makePlayer();
    this.setState('idle');
  }

  /** טוען את הרקע והאפקט של המפה הנוכחית (גם אחרי טעינת גופן) */
  refreshArt() {
    this.bg = Art.getBackground(this.map);
    this.vignette = Art.getVignette(this.map.theme.vignette);
  }

  setScale(s) {
    this.scale = s;
  }

  setState(s) {
    this.state = s;
    this.hooks.onState && this.hooks.onState(s);
  }

  // ---------- מחזור חיים ----------

  start() {
    this.score = 0;
    this.round = 1;
    this.fines = 0;
    this.particles.length = 0;
    this.floaters.length = 0;
    this.newRound();
  }

  nextRound() {
    if (this.state !== 'roundEnd') return;
    this.round++;
    this.newRound();
  }

  newRound() {
    this.map = mapForRound(this.round);
    this.refreshArt();
    this.buildLanes();
    this.buildStalls();
    this.buildPickups();
    this.resetPlayer();
    this.roundTotal = roundTime(this.round);
    this.timeLeft = this.roundTotal;
    const plan = stealPlan(this.round);
    this.stealT = plan ? rand(plan.first[0], plan.first[1]) : Infinity;
    this.hitsLeft = freeHits(this.round);
    this.carSayT = rand(2, 4);
    this._lastTick = -1;
    this.floaters.push(
      { x: W / 2, y: 6.0 * T, text: `סיבוב ${this.round}`, life: 2.6, max: 2.6, color: '#ffffff', size: 46, vy: 0 },
      { x: W / 2, y: 6.0 * T + 40, text: this.map.name, life: 2.6, max: 2.6, color: '#ffd23f', size: 28, vy: 0 },
      { x: W / 2, y: 6.0 * T + 70, text: roundName(this.round), life: 2.6, max: 2.6, color: '#bcd4ff', size: 20, vy: 0 },
    );
    this.setState('ready');
  }

  stop() {
    this.paused = false;
    this.setState('idle');
  }

  buildPickups() {
    const cols = [...Array(COLS).keys()].filter((c) => c !== START_COL);
    for (let i = cols.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cols[i], cols[j]] = [cols[j], cols[i]];
    }
    this.pickups = cols.slice(0, coffeeCount(this.round)).map((col) => ({ col, row: 5, got: false }));
  }

  makePlayer() {
    return {
      col: START_COL, row: START_ROW, fx: START_COL, fy: START_ROW,
      from: { col: START_COL, row: START_ROW }, t: 0, moving: false,
      heading: -Math.PI / 2, queue: null, invuln: 0, spin: 0,
    };
  }

  resetPlayer() {
    this.player = this.makePlayer();
  }

  // ---------- בניית המגרש ----------

  buildLanes() {
    this.lanes = [];
    this.laneByRow = {};
    const { kinds, dirs } = this.map;
    const active = new Set(activeLanes(this.round, this.map));
    const f = trafficSpeedFactor(this.round);
    for (let row = 1; row < START_ROW; row++) {
      const kind = kinds[row];
      if (kind !== 'road' && kind !== 'path') continue;
      const dir = dirs[row];
      const lane = { row, kind, dir, active: active.has(row), items: [] };
      if (lane.active && kind === 'road') {
        const n = carsPerLane(this.round);
        const speed = Math.min((1.5 + Math.random() * 1.4) * f, 4.4);
        lane.speed = speed;
        const gap = ROAD_LOOP / n;
        const base = rand(0, gap);
        for (let i = 0; i < n; i++) {
          const warden = this.round >= 3 && Math.random() < 0.12;
          lane.items.push({
            x: -2 + ((base + i * gap + rand(0, gap * 0.22)) % ROAD_LOOP),
            type: warden ? 'warden' : pick(CAR_TYPES),
            color: warden ? '#f4f6f8' : pick(CAR_COLORS),
          });
        }
      } else if (lane.active && kind === 'path') {
        const n = this.round >= 6 ? 3 : 2;
        lane.speed = Math.min(rand(0.8, 1.2) * (1 + 0.04 * (this.round - 1)), 1.9);
        const gap = PATH_LOOP / n;
        const base = rand(0, gap);
        for (let i = 0; i < n; i++) {
          lane.items.push({
            x: -1 + ((base + i * gap + rand(0, gap * 0.2)) % PATH_LOOP),
            v: Art.LECTURERS[Math.floor(Math.random() * Art.LECTURERS.length)],
            phase: rand(0, 6),
            pauseIn: rand(1.5, 4),
            pauseFor: 0,
          });
        }
      }
      this.lanes.push(lane);
      this.laneByRow[row] = lane;
    }
  }

  buildStalls() {
    const free = Math.min(freeStallCount(this.round), COLS);
    const idx = [...Array(COLS).keys()];
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    const freeSet = new Set(idx.slice(0, free));
    this.stalls = [];
    for (let c = 0; c < COLS; c++) {
      this.stalls.push(
        freeSet.has(c)
          ? { state: 'free', t: 0 }
          : { state: 'taken', t: 0, car: this.randomCar(), jitter: rand(-0.04, 0.04), off: rand(-3, 3) },
      );
    }
  }

  randomCar() {
    return { type: pick(CAR_TYPES), color: pick(CAR_COLORS) };
  }

  // ---------- קלט ----------

  tryMove(dx, dy) {
    if (this.state !== 'ready' && this.state !== 'playing') return;
    const p = this.player;
    if (p.moving) {
      p.queue = [dx, dy];
      return;
    }
    this.doMove(dx, dy);
  }

  doMove(dx, dy) {
    const p = this.player;
    const nc = p.col + dx, nr = p.row + dy;
    p.heading = Math.atan2(dy, dx);
    if (nc < 0 || nc >= COLS || nr < 0 || nr > START_ROW) return;
    if (nr === 0) {
      const st = this.stalls[nc];
      if (st.state !== 'free' && st.state !== 'warn') {
        sfx.bump();
        this.shake = Math.max(this.shake, 0.12);
        return;
      }
    }
    if (this.state === 'ready') this.setState('playing');
    p.from = { col: p.col, row: p.row };
    p.col = nc;
    p.row = nr;
    p.moving = true;
    p.t = 0;
    sfx.move();
    this.puff(p.fx, p.fy, 2);
  }

  // ---------- עדכון ----------

  update(dtRaw) {
    if (this.paused) return;
    const dt = Math.min(dtRaw, 0.05);
    this.time += dt;
    this.updateTraffic(dt);
    this.updateStalls(dt);
    this.updateParticles(dt);
    this.shake = Math.max(0, this.shake - dt);
    this.flash = Math.max(0, this.flash - dt * 2.2);

    switch (this.state) {
      case 'ready':
        this.updatePlayer(dt);
        break;
      case 'playing':
        this.updatePlayer(dt);
        if (this.state !== 'playing') break;
        this.updateTimer(dt);
        this.updateSteal(dt);
        if (this.state === 'playing') this.checkCollisions();
        break;
      case 'hit':
        this.hitT -= dt;
        this.player.spin += dt * 14;
        if (this.hitT <= 0) this.afterHit();
        break;
      case 'parking':
        this.parkT -= dt;
        if (this.parkT <= 0) this.finishRound();
        break;
      default:
    }
    this.emitHud();
  }

  updateTraffic(dt) {
    this.carSayT -= dt;
    if (this.carSayT <= 0) {
      this.carSayT = rand(3, 6);
      const cands = [];
      for (const lane of this.lanes) {
        if (lane.active && lane.kind === 'road') {
          for (const car of lane.items) if (car.x > 0.8 && car.x < COLS - 1.8) cands.push(car);
        }
      }
      if (cands.length) {
        const c = pick(cands);
        c.say = pick(Art.CAR_QUOTES);
        c.sayT = 1.5;
      }
    }
    for (const lane of this.lanes) {
      if (!lane.active) continue;
      if (lane.kind === 'road') {
        for (const car of lane.items) {
          if (car.sayT > 0) car.sayT -= dt;
          car.x += lane.dir * lane.speed * dt;
          if (lane.dir > 0 && car.x >= -2 + ROAD_LOOP) car.x -= ROAD_LOOP;
          if (lane.dir < 0 && car.x < -2) car.x += ROAD_LOOP;
        }
      } else {
        for (const m of lane.items) {
          m.phase += dt;
          if (m.pauseFor > 0) {
            m.pauseFor -= dt;
            continue;
          }
          m.pauseIn -= dt;
          if (m.pauseIn <= 0) {
            m.pauseFor = rand(1.1, 1.7);
            m.quote = pick(Art.LECT_QUOTES);
            m.pauseIn = rand(2.5, 5);
          }
          m.x += lane.dir * lane.speed * dt;
          if (lane.dir > 0 && m.x >= -1 + PATH_LOOP) m.x -= PATH_LOOP;
          if (lane.dir < 0 && m.x < -1) m.x += PATH_LOOP;
        }
      }
    }
  }

  updatePlayer(dt) {
    const p = this.player;
    if (p.invuln > 0) p.invuln -= dt;
    if (!p.moving) return;
    p.t = Math.min(1, p.t + dt / HOP);
    const e = 1 - (1 - p.t) * (1 - p.t);
    p.fx = lerp(p.from.col, p.col, e);
    p.fy = lerp(p.from.row, p.row, e);
    if (p.t >= 1) {
      p.moving = false;
      p.fx = p.col;
      p.fy = p.row;
      this.collect();
      if (p.row === 0) {
        this.park();
        return;
      }
      if (p.queue) {
        const q = p.queue;
        p.queue = null;
        this.doMove(q[0], q[1]);
      }
    }
  }

  collect() {
    const p = this.player;
    for (const k of this.pickups) {
      if (k.got || k.col !== p.col || k.row !== p.row) continue;
      k.got = true;
      this.timeLeft += COFFEE_SECONDS;
      this.score += COFFEE_POINTS;
      const x = (k.col + 0.5) * T, y = rowY(k.row);
      this.floaters.push({ x, y: y - 10, text: `+${COFFEE_SECONDS} שניות`, life: 1.1, max: 1.1, color: '#7dffb0', size: 24 });
      this.puffAt(x, y, 6);
      this.sparks(x, y, 8);
      sfx.coffee();
      haptic(25);
      this.hooks.onToast && this.hooks.onToast(joke('coffee'), 'good');
    }
  }

  updateTimer(dt) {
    this.timeLeft -= dt;
    const sec = Math.ceil(this.timeLeft);
    if (this.timeLeft <= 5 && this.timeLeft > 0 && sec !== this._lastTick) {
      this._lastTick = sec;
      sfx.tick();
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.fine('time');
    }
  }

  updateSteal(dt) {
    this.stealT -= dt;
    if (this.stealT > 0) return;
    const plan = stealPlan(this.round);
    this.stealT = plan ? rand(plan.gap[0], plan.gap[1]) : Infinity;
    const p = this.player;
    const free = [];
    this.stalls.forEach((st, c) => {
      const closeToPlayer = p.row <= 2 && Math.abs(p.col - c) <= 1;
      if (st.state === 'free' && !closeToPlayer) free.push(c);
    });
    const totalFree = this.stalls.filter((s) => s.state === 'free').length;
    if (totalFree < 2 || !free.length) return;
    const c = pick(free);
    this.stalls[c].state = 'warn';
    this.stalls[c].t = 1.4;
    sfx.warn();
    this.floaters.push({ x: (c + 0.5) * T, y: 1.1 * T, text: '!', life: 1.3, max: 1.3, color: '#ff4d5e', size: 34 });
  }

  updateStalls(dt) {
    const p = this.player;
    this.stalls.forEach((st, c) => {
      if (st.state === 'warn') {
        st.t -= dt;
        if (st.t <= 0) {
          const playerHeadingHere = p.col === c && p.row <= 1;
          const othersFree = this.stalls.filter((s, i) => i !== c && (s.state === 'free' || s.state === 'warn')).length;
          if (playerHeadingHere || othersFree < 1 || this.state === 'parking' || this.state === 'roundEnd') {
            st.state = 'free';
          } else {
            st.state = 'incoming';
            st.t = 0;
            st.car = this.randomCar();
            st.jitter = rand(-0.04, 0.04);
            st.off = rand(-3, 3);
            sfx.honk();
          }
        }
      } else if (st.state === 'incoming') {
        st.t += dt / 0.65;
        if (st.t >= 1) {
          st.state = 'taken';
          this.puffAt((c + 0.5) * T, 1.25 * T + 30, 5);
        }
      }
    });
  }

  checkCollisions() {
    const p = this.player;
    if (p.invuln > 0 || p.row === 0) return;
    const cx = p.fx + 0.5;
    const hs = hitScale(this.round);
    const rows = new Set([Math.round(p.fy)]);
    const fr = p.fy - Math.floor(p.fy);
    if (fr > 0.3 && fr < 0.7) {
      rows.add(Math.floor(p.fy));
      rows.add(Math.ceil(p.fy));
    }
    for (const r of rows) {
      const lane = this.laneByRow[r];
      if (!lane || !lane.active) continue;
      if (lane.kind === 'road') {
        for (const car of lane.items) {
          if (Math.abs(car.x - cx) < 0.92 * hs) return this.fine('car', car.x, r);
        }
      } else {
        for (const m of lane.items) {
          if (Math.abs(m.x - cx) < 0.44 * hs) return this.fine('lecturer', m.x, r);
        }
      }
    }
  }

  // ---------- אירועים ----------

  fine(kind) {
    // בשני הסיבובים הראשונים הפגיעה הראשונה היא אזהרה בלבד
    const free = kind !== 'time' && this.hitsLeft > 0;
    if (free) this.hitsLeft--;
    else this.fines++;
    this.hitKind = kind;
    this.hitT = 0.8;
    this.player.spin = 0;
    this.player.queue = null;
    this.shake = 0.35;
    this.flash = 1;
    const p = this.player;
    this.sparks((p.fx + 0.5) * T, rowY(p.fy), 18);
    if (kind === 'time') sfx.over();
    else sfx.hit();
    haptic([70, 40, 90]);
    this.floaters.push({
      x: (p.fx + 0.5) * T, y: rowY(p.fy) - 34, text: kind === 'time' ? 'נגמר הזמן!' : joke('bonk'),
      life: 1.0, max: 1.0, color: free ? '#ffd23f' : '#ff6a77', size: 30,
    });
    if (free) this.hooks.onToast && this.hooks.onToast(joke('warn'), 'warn');
    else this.hooks.onToast && this.hooks.onToast(joke(kind, this.map.id), 'bad');
    this.setState('hit');
  }

  afterHit() {
    if (this.fines >= MAX_FINES) {
      this.setState('gameOver');
      sfx.over();
      this.hooks.onGameOver && this.hooks.onGameOver({
        score: this.score, round: this.round, joke: joke('over'),
      });
      return;
    }
    this.resetPlayer();
    if (this.hitKind === 'time') {
      this.timeLeft = this.roundTotal;
      this._lastTick = -1;
      this.setState('ready');
    } else {
      this.player.invuln = 0.6;
      this.setState('playing');
    }
  }

  park() {
    const p = this.player;
    this.stalls[p.col].state = 'player';
    p.heading = -Math.PI / 2;
    const secs = Math.max(0, Math.floor(this.timeLeft));
    const base = 100, bonus = secs * 10;
    const gained = (base + bonus) * this.round;
    this.score += gained;
    this.lastRound = { round: this.round, base, secs, bonus, gained, joke: joke('park', this.map.id) };
    this.parkT = 0.95;
    this.shake = 0.1;
    this.confetti((p.col + 0.5) * T, 1.1 * T, 46);
    this.floaters.push({ x: (p.col + 0.5) * T, y: 1.0 * T, text: `+${gained}`, life: 1.2, max: 1.2, color: '#ffd23f', size: 30 });
    sfx.park();
    haptic([30, 50, 30, 50, 80]);
    this.setState('parking');
  }

  finishRound() {
    this.setState('roundEnd');
    this.hooks.onRoundEnd && this.hooks.onRoundEnd(this.lastRound);
  }

  emitHud() {
    this.hooks.onHud && this.hooks.onHud({
      score: this.score, round: this.round, fines: this.fines,
      time: Math.max(0, Math.ceil(this.timeLeft)),
      frac: this.roundTotal ? Math.min(1, Math.max(0, this.timeLeft / this.roundTotal)) : 1,
      ready: this.state === 'ready',
    });
  }

  // ---------- חלקיקים ----------

  puff(fx, fy, n) {
    this.puffAt((fx + 0.5) * T, rowY(fy), n);
  }

  puffAt(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.particles.push({
        kind: 'smoke', x: x + rand(-6, 6), y: y + rand(-6, 6),
        vx: rand(-14, 14), vy: rand(-14, 14), life: 0.5, max: 0.5, size: rand(4, 8),
      });
    }
  }

  sparks(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, Math.PI * 2), s = rand(80, 240);
      this.particles.push({
        kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0.55, max: 0.55, size: rand(2, 4), color: pick(['#ffd23f', '#ff8a00', '#fff3b0']),
      });
    }
    this.puffAt(x, y, 8);
  }

  confetti(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, 0), s = rand(120, 380);
      this.particles.push({
        kind: 'conf', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 1.2, max: 1.2, size: rand(4, 8), rot: rand(0, 6), vr: rand(-12, 12),
        color: pick(['#ffd23f', '#2f7bff', '#ff5a36', '#52d68a', '#ffffff', '#ff6fb5']),
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'conf') {
        p.vy += 520 * dt;
        p.vx *= 0.99;
        p.rot += p.vr * dt;
      } else if (p.kind === 'smoke') {
        p.size += dt * 10;
      } else {
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= (f.vy === undefined ? 36 : f.vy) * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  // ---------- ציור ----------

  draw() {
    const { ctx, canvas } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const k = this.scale;
    let sx = 0, sy = 0;
    if (this.shake > 0) {
      const a = Math.min(1, this.shake * 4) * 6;
      sx = rand(-a, a);
      sy = rand(-a, a);
    }
    ctx.setTransform(k, 0, 0, k, sx * k, sy * k);
    ctx.drawImage(this.bg, 0, 0, W, H);

    this.drawStalls();
    this.drawLed();
    for (const lane of this.lanes) {
      if (!lane.active) continue;
      if (lane.kind === 'road') this.drawRoadLane(lane);
    }
    for (const lane of this.lanes) {
      if (lane.active && lane.kind === 'path') this.drawPathLane(lane);
    }
    this.drawPickups();
    this.drawPlayer();
    this.drawBubbles();
    this.drawParticles();

    ctx.setTransform(k, 0, 0, k, 0, 0);
    ctx.drawImage(this.vignette, 0, 0, W, H);
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,40,60,${this.flash * 0.28})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /** שלט LED בראש החניון: מספר החניות הפנויות באמת, מתעדכן חי */
  drawLed() {
    const ctx = this.ctx;
    const n = this.stalls.filter((s) => s.state === 'free' || s.state === 'warn').length;
    const col = n === 0 ? '#ff4a3d' : n <= 2 ? '#ffb02e' : '#4dff88';
    ctx.save();
    ctx.font = '700 12px Rubik, "Segoe UI", Arial, sans-serif';
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = col;
    ctx.shadowBlur = 6;
    ctx.fillStyle = col;
    ctx.fillText(`פנויות: ${n}`, W - 118 + 52, 14);
    ctx.restore();
  }

  drawStalls() {
    const ctx = this.ctx;
    this.stalls.forEach((st, c) => {
      const cx = (c + 0.5) * T;
      const cy = 1.25 * T;
      if (st.state === 'taken' || st.state === 'incoming') {
        const spr = Art.carSprite(st.car.type, st.car.color, PARKED_LEN);
        let y = cy + (st.off || 0);
        let alpha = 1;
        if (st.state === 'incoming') {
          const e = 1 - Math.pow(1 - st.t, 3);
          y = lerp(cy + 1.4 * T, y, e);
          alpha = Math.min(1, st.t * 3);
        }
        const ang = -Math.PI / 2 + (st.jitter || 0);
        Art.drawShadow(ctx, cx, y, ang, PARKED_LEN, PARKED_LEN * 0.43, 0.9);
        Art.drawSprite(ctx, spr, cx, y, ang, 1, alpha);
      } else if (st.state === 'free' || st.state === 'warn') {
        this.drawFreeMarker(cx, cy, c, st);
      }
    });
  }

  drawFreeMarker(cx, cy, c, st) {
    const ctx = this.ctx;
    const warn = st.state === 'warn';
    const pulse = 0.5 + 0.5 * Math.sin(this.time * (warn ? 14 : 4) + c);
    const col = warn ? '255,77,94' : '70,160,255';
    ctx.save();
    ctx.fillStyle = `rgba(${col},${0.1 + pulse * (warn ? 0.2 : 0.1)})`;
    rrect(ctx, c * T + 4, 0.66 * T, T - 8, 1.28 * T, 6);
    ctx.fill();
    ctx.strokeStyle = `rgba(${col},${0.55 + pulse * 0.4})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -this.time * 14;
    ctx.stroke();
    ctx.setLineDash([]);
    // שלט P
    const s = 34 + pulse * 3;
    const bx = cx + (warn ? Math.sin(this.time * 40) * 1.6 : 0);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    rrect(ctx, bx - s / 2 + 2, cy - s / 2 + 3, s, s, 7);
    ctx.fill();
    ctx.fillStyle = warn ? '#e23a4c' : '#1d6df0';
    rrect(ctx, bx - s / 2, cy - s / 2, s, s, 7);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.2;
    rrect(ctx, bx - s / 2 + 2.5, cy - s / 2 + 2.5, s - 5, s - 5, 5);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '800 24px Rubik, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(warn ? '!' : 'P', bx, cy + 1.5);
    ctx.restore();
  }

  drawRoadLane(lane) {
    const ctx = this.ctx;
    const y = rowY(lane.row);
    const ang = lane.dir > 0 ? 0 : Math.PI;
    for (const car of lane.items) {
      const x = (car.x + 0.5) * T;
      if (x < -T * 2 || x > W + T * 2) continue;
      const spr = Art.carSprite(car.type, car.color, TRAFFIC_LEN);
      Art.drawShadow(ctx, x, y, ang, TRAFFIC_LEN, TRAFFIC_LEN * 0.43);
      Art.drawSprite(ctx, spr, x, y, ang);
    }
  }

  drawPathLane(lane) {
    const ctx = this.ctx;
    const y = rowY(lane.row);
    for (const m of lane.items) {
      const x = (m.x + 0.5) * T;
      if (x < -T || x > W + T) continue;
      Art.drawLecturer(ctx, x, y, lane.dir, m.phase, m.v, m.pauseFor > 0);
    }
  }

  drawPickups() {
    const ctx = this.ctx;
    for (const k of this.pickups) {
      if (k.got) continue;
      const x = (k.col + 0.5) * T, y = rowY(k.row);
      const bob = Math.sin(this.time * 3 + k.col) * 3;
      const gl = ctx.createRadialGradient(x, y, 2, x, y, 30);
      gl.addColorStop(0, 'rgba(255,230,120,.65)');
      gl.addColorStop(1, 'rgba(255,230,120,0)');
      ctx.fillStyle = gl;
      ctx.fillRect(x - 32, y - 32, 64, 64);
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 13, 11, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '30px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('☕', x, y + bob);
    }
  }

  drawBubbles() {
    const ctx = this.ctx;
    for (const lane of this.lanes) {
      if (!lane.active) continue;
      const y = rowY(lane.row);
      if (lane.kind === 'path') {
        for (const m of lane.items) {
          if (m.pauseFor > 0 && m.quote) Art.drawBubble(ctx, (m.x + 0.5) * T, y - 32, m.quote, Math.min(1, m.pauseFor * 4));
        }
      } else {
        for (const car of lane.items) {
          if (car.sayT > 0 && car.say) Art.drawBubble(ctx, (car.x + 0.5) * T, y - 30, car.say, Math.min(1, car.sayT * 4));
        }
      }
    }
  }

  drawPlayer() {
    const ctx = this.ctx;
    const p = this.player;
    if (this.state === 'idle') return;
    const x = (p.fx + 0.5) * T;
    const y = rowY(p.fy);
    const spr = Art.carSprite('hatch', PLAYER_COLOR, PLAYER_LEN, { stripe: true });
    let ang = p.heading;
    let sc = 1;
    if (p.moving) sc = 1 + 0.07 * Math.sin(p.t * Math.PI);
    if (this.state === 'hit') {
      ang += p.spin;
      sc = Math.max(0.9, 1 - this.hitT * 0.05);
    }
    // הילה מתחת לרכב כדי שיבלוט
    const glow = ctx.createRadialGradient(x, y, 6, x, y, 52);
    const g1 = this.state === 'hit' ? '255,60,70' : '255,210,63';
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 5);
    glow.addColorStop(0, `rgba(${g1},${0.32 + pulse * 0.12})`);
    glow.addColorStop(1, `rgba(${g1},0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(x - 56, y - 56, 112, 112);

    const blink = p.invuln > 0 && Math.floor(this.time * 14) % 2 === 0;
    Art.drawShadow(ctx, x, y, ang, PLAYER_LEN * sc, PLAYER_LEN * 0.43 * sc, 1 + (p.moving ? 0.4 : 0));
    Art.drawSprite(ctx, spr, x, y, ang, sc, blink ? 0.45 : 1);

    if (this.state === 'ready') {
      // חץ קטן מעל הרכב שמזמין לצאת לדרך
      const bounce = Math.sin(this.time * 6) * 4;
      ctx.fillStyle = 'rgba(255,255,255,.95)';
      ctx.beginPath();
      ctx.moveTo(x, y - 54 + bounce);
      ctx.lineTo(x - 11, y - 38 + bounce);
      ctx.lineTo(x + 11, y - 38 + bounce);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawParticles() {
    const ctx = this.ctx;
    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.save();
      if (p.kind === 'smoke') {
        ctx.fillStyle = `rgba(210,214,222,${a * 0.4})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a + 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, a * 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
      ctx.restore();
    }
    for (const f of this.floaters) {
      const a = Math.min(1, f.life / f.max * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${f.size}px Rubik, "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10,14,28,.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
