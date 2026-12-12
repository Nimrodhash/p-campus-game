// חיבור בין הממשק (HTML) למנוע המשחק, ל-Firebase ולקלט.

import { Game } from './game.js';
import * as Art from './art.js';
import * as backend from './backend.js';
import { sfx } from './audio.js';
import { attachInput } from './input.js';
import { W, H, PLAYER_COLOR, CAR_COLORS, CAR_TYPES, pick, rand } from './config.js';

const $ = (id) => document.getElementById(id);

const screens = { start: $('screen-start'), game: $('screen-game') };
let current = 'start';
function showScreen(name) {
  current = name;
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('active', k === name);
  if (name === 'game') fit();
}

// ---------- כינוי ----------
const NICK_KEY = 'pc_nick';
function sanitizeNick(raw) {
  const cleaned = String(raw).replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim();
  return [...cleaned].slice(0, 15).join('');
}
let nickname = '';
try { nickname = sanitizeNick(localStorage.getItem(NICK_KEY) || ''); } catch (e) { /* ignore */ }
$('nick').value = nickname;

// ---------- לוח מובילים ----------
function renderBoard(ol, rows, emptyText = 'עדיין אין תוצאות. תהיה הראשון!') {
  ol.replaceChildren();
  if (!rows.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = emptyText;
    ol.append(li);
    return;
  }
  const medals = ['🥇', '🥈', '🥉'];
  rows.forEach((r, i) => {
    const li = document.createElement('li');
    if (r.isMe) li.className = 'me';
    const rank = document.createElement('span');
    rank.className = 'rank';
    rank.textContent = medals[i] || String(i + 1);
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = r.nickname;
    const pts = document.createElement('span');
    pts.className = 'pts';
    pts.textContent = r.score.toLocaleString('en-US');
    const small = document.createElement('small');
    small.textContent = `סיבוב ${r.round}`;
    pts.append(small);
    li.append(rank, name, pts);
    ol.append(li);
  });
}

async function loadBoard(ol) {
  try {
    renderBoard(ol, await backend.getTop(10));
  } catch (e) {
    console.error(e);
    renderBoard(ol, [], 'לא הצלחנו לטעון את הלוח כרגע.');
  }
}

$('localNotice').hidden = backend.mode !== 'local';
$('btnRefresh').addEventListener('click', () => loadBoard($('boardStart')));
backend.warmUp();
loadBoard($('boardStart'));

// ---------- המשחק ----------
const canvas = $('game');
const hudCache = {};
function setText(id, v) {
  if (hudCache[id] !== v) {
    hudCache[id] = v;
    $(id).textContent = v;
  }
}

let toastTimer = null;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

const game = new Game(canvas, {
  onHud(s) {
    setText('hudScore', s.score.toLocaleString('en-US'));
    setText('hudRound', String(s.round));
    setText('timerText', String(s.time));
    $('timerFill').style.width = `${(s.frac * 100).toFixed(1)}%`;
    const low = !s.ready && s.time <= 5;
    if (hudCache.low !== low) {
      hudCache.low = low;
      document.querySelector('.timer').classList.toggle('low', low);
    }
    if (hudCache.fines !== s.fines) {
      hudCache.fines = s.fines;
      document.querySelectorAll('#hudFines .ticket').forEach((t, i) => t.classList.toggle('used', i < s.fines));
    }
  },
  onState(st) {
    $('hint').classList.toggle('off', st !== 'ready');
    if (st === 'ready') {
      $('hint').textContent = game.round === 1
        ? 'החלק או לחץ על חץ כדי לצאת לדרך. הטיימר מתחיל בתזוזה הראשונה.'
        : 'מוכן? הטיימר מתחיל בתזוזה הראשונה.';
    }
  },
  onToast: (text) => toast(text),
  onRoundEnd(info) {
    $('roundSum').textContent = `קיבלת ${info.gained.toLocaleString('en-US')} נקודות\n(${info.base} בסיס + ${info.bonus} על ${info.secs} שניות) × סיבוב ${info.round}`;
    $('roundJoke').textContent = info.joke;
    $('roundCard').hidden = false;
    $('btnNext').focus({ preventScroll: true });
  },
  async onGameOver(info) {
    $('overJoke').textContent = info.joke;
    $('overScore').textContent = info.score.toLocaleString('en-US');
    $('overRound').textContent = String(info.round);
    $('overSaved').textContent = info.score > 0 ? 'שומר את התוצאה...' : '';
    $('boardOver').replaceChildren();
    $('overCard').hidden = false;
    try {
      if (info.score > 0) {
        const res = await backend.saveScore({ nickname, score: info.score, round: info.round });
        $('overSaved').textContent = res.improved ? 'שיא אישי חדש נשמר בלוח!' : `השיא האישי שלך: ${res.best.toLocaleString('en-US')}`;
      }
    } catch (e) {
      console.error(e);
      $('overSaved').textContent = 'לא הצלחנו לשמור את התוצאה כרגע.';
      $('overSaved').style.color = '#ff9aa5';
    }
    await loadBoard($('boardOver'));
  },
});

function fit() {
  const st = $('stage');
  const aw = st.clientWidth, ah = st.clientHeight;
  if (!aw || !ah) return;
  const s = Math.min(aw / W, ah / H);
  const cssW = Math.floor(W * s), cssH = Math.floor(H * s);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  game.setScale(canvas.width / W);
}
new ResizeObserver(() => current === 'game' && fit()).observe($('stage'));
window.addEventListener('resize', () => current === 'game' && fit());

function startGame() {
  $('roundCard').hidden = true;
  $('overCard').hidden = true;
  $('overSaved').style.color = '';
  hudCache.fines = -1;
  showScreen('game');
  fit();
  game.start();
}

$('nickForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const n = sanitizeNick($('nick').value);
  $('nickErr').hidden = n.length > 0;
  if (!n) return;
  nickname = n;
  $('nick').value = n;
  try { localStorage.setItem(NICK_KEY, n); } catch (err) { /* ignore */ }
  sfx.move(); // מפעיל את האודיו אחרי מחווה של המשתמש
  backend.warmUp();
  startGame();
});

$('btnNext').addEventListener('click', () => {
  $('roundCard').hidden = true;
  game.nextRound();
});
$('btnAgain').addEventListener('click', startGame);
$('btnMenu').addEventListener('click', () => {
  $('overCard').hidden = true;
  showScreen('start');
  loadBoard($('boardStart'));
});

const muteBtn = $('btnMute');
const paintMute = () => { muteBtn.textContent = sfx.isMuted() ? '🔇' : '🔊'; };
paintMute();
muteBtn.addEventListener('click', () => {
  sfx.setMuted(!sfx.isMuted());
  paintMute();
});

attachInput({
  canvas,
  dpad: $('dpad'),
  isGameActive: () => current === 'game',
  onMove: (dx, dy) => game.tryMove(dx, dy),
  onConfirm: () => {
    if (!$('roundCard').hidden) $('btnNext').click();
    else if (!$('overCard').hidden) $('btnAgain').click();
  },
});

// ---------- פס אנימציה במסך הפתיחה ----------
const strip = $('strip');
const sg = strip.getContext('2d');
const SW = 640, SH = 150;
strip.width = SW * 2;
strip.height = SH * 2;
const stripCars = [];
for (let i = 0; i < 7; i++) {
  const top = i % 2 === 0;
  stripCars.push({
    x: rand(-60, SW + 60), dir: top ? 1 : -1, y: top ? 50 : 104,
    speed: rand(38, 78), type: pick(CAR_TYPES), color: pick(CAR_COLORS), len: 86,
  });
}
stripCars.push({ x: 120, dir: 1, y: 50, speed: 54, type: 'hatch', color: PLAYER_COLOR, len: 92, hero: true });

function drawStrip(dt, t) {
  sg.setTransform(2, 0, 0, 2, 0, 0);
  const bg = sg.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#3f4550');
  bg.addColorStop(1, '#343944');
  sg.fillStyle = bg;
  sg.fillRect(0, 0, SW, SH);
  sg.fillStyle = '#c9ced6';
  sg.fillRect(0, 0, SW, 7);
  sg.fillRect(0, SH - 7, SW, 7);
  sg.fillStyle = '#4a9b58';
  sg.fillRect(0, 0, SW, 3);
  sg.fillRect(0, SH - 3, SW, 3);
  sg.strokeStyle = 'rgba(255,255,255,.65)';
  sg.lineWidth = 2.5;
  sg.setLineDash([22, 16]);
  sg.lineDashOffset = -t * 20;
  sg.beginPath();
  sg.moveTo(0, SH / 2);
  sg.lineTo(SW, SH / 2);
  sg.stroke();
  sg.setLineDash([]);
  for (const c of stripCars) {
    c.x += c.dir * c.speed * dt;
    if (c.dir > 0 && c.x > SW + 80) c.x = -80;
    if (c.dir < 0 && c.x < -80) c.x = SW + 80;
    const ang = c.dir > 0 ? 0 : Math.PI;
    const spr = Art.carSprite(c.type, c.color, c.len, c.hero ? { stripe: true } : {});
    if (c.hero) {
      const gl = sg.createRadialGradient(c.x, c.y, 6, c.x, c.y, 60);
      gl.addColorStop(0, 'rgba(255,210,63,.4)');
      gl.addColorStop(1, 'rgba(255,210,63,0)');
      sg.fillStyle = gl;
      sg.fillRect(c.x - 64, c.y - 64, 128, 128);
    }
    Art.drawShadow(sg, c.x, c.y, ang, c.len, c.len * 0.43);
    Art.drawSprite(sg, spr, c.x, c.y, ang);
  }
}

// ---------- לולאה ראשית ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (current === 'game') {
    game.update(dt);
    game.draw();
  } else {
    drawStrip(dt, now / 1000);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (new URLSearchParams(location.search).has('debug')) window.__pc = { game };
