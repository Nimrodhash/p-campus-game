// חיבור בין הממשק (HTML) למנוע המשחק, ל-Firebase ולקלט.

import { Game } from './game.js';
import * as Art from './art.js';
import * as backend from './backend.js';
import { sfx } from './audio.js';
import { attachInput } from './input.js';
import { W, H, PLAYER_COLOR, CAR_COLORS, CAR_TYPES, ROUND_HINTS, pick, rand } from './config.js';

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
/** מחזיר הודעת שגיאה אם הכינוי לא תקין, אחרת מחרוזת ריקה */
function nickProblem(n) {
  if (!n) return 'כתוב כינוי באותיות, מספרים או רווחים.';
  if (!/[\p{L}\p{N}]/u.test(n)) return 'הכינוי חייב לכלול לפחות אות או מספר.';
  if (n.startsWith('__') || n.endsWith('__') || n === '.' || n === '..') return 'הכינוי לא תקין. נסה כינוי אחר.';
  return '';
}
const CLAIM_KEY = 'pc_claimed'; // הכינוי האחרון שתפסנו, כדי לשחרר אותו כשעוברים לכינוי חדש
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
function toast(text, kind = 'bad') {
  const el = $('toast');
  el.textContent = text;
  el.className = `toast show ${kind}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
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
      $('hint').textContent = ROUND_HINTS[game.round] || 'מוכן? הטיימר מתחיל בתזוזה הראשונה.';
    }
  },
  onToast: (text, kind) => toast(text, kind),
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

// אחרי שהגופן נטען מציירים מחדש את שלטי החניונים בגופן הנכון
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => {
    Art.resetBackgrounds();
    game.refreshArt();
  });
}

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
  $('pauseCard').hidden = true;
  $('overSaved').style.color = '';
  hudCache.fines = -1;
  showScreen('game');
  fit();
  game.start();
}

function showNickError(msg) {
  const el = $('nickErr');
  el.textContent = msg;
  el.hidden = !msg;
}

let starting = false;
$('nickForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (starting) return;
  const n = sanitizeNick($('nick').value);
  $('nick').value = n;
  const problem = nickProblem(n);
  showNickError(problem);
  if (problem) return;

  starting = true;
  const btn = $('btnStart');
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'בודק את הכינוי...';
  sfx.move(); // מפעיל את האודיו אחרי מחווה של המשתמש
  try {
    const res = await backend.claimNickname(n);
    if (!res.ok) {
      showNickError(res.reason === 'denied'
        ? 'השרת סירב לשמור את הכינוי (בעיית הרשאות). זו תקלה בהגדרות, לא בכינוי.'
        : 'הכינוי הזה כבר תפוס. נסה כינוי אחר.');
      return;
    }
  } catch (err) {
    console.error(err);
    showNickError('לא הצלחנו לבדוק את הכינוי. בדוק חיבור לאינטרנט ונסה שוב.');
    return;
  } finally {
    starting = false;
    btn.disabled = false;
    btn.textContent = label;
  }

  // שחרור הכינוי הקודם שלי, כדי שלא יישאר נעול סתם
  let prevClaim = '';
  try { prevClaim = localStorage.getItem(CLAIM_KEY) || ''; } catch (err) { /* ignore */ }
  if (prevClaim && backend.nickKey(prevClaim) !== backend.nickKey(n)) backend.releaseNickname(prevClaim);
  try {
    localStorage.setItem(CLAIM_KEY, n);
    localStorage.setItem(NICK_KEY, n);
  } catch (err) { /* ignore */ }
  nickname = n;
  startGame();
});

// ---------- חזרה לתפריט באמצע משחק ----------
function pauseGame() {
  if (current !== 'game') return;
  if (!$('overCard').hidden) return;
  if (game.state === 'idle' || game.state === 'gameOver') return;
  game.paused = true;
  $('pauseCard').hidden = false;
  $('btnResume').focus({ preventScroll: true });
}
function resumeGame() {
  game.paused = false;
  $('pauseCard').hidden = true;
}
function leaveToMenu() {
  const score = game.score, round = game.round;
  game.stop();
  for (const id of ['pauseCard', 'roundCard', 'overCard']) $(id).hidden = true;
  showScreen('start');
  // שומרים את מה שנצבר עד כה, ורק אחרי זה מרעננים את הלוח
  const done = score > 0 ? backend.saveScore({ nickname, score, round }).catch(() => {}) : Promise.resolve();
  done.then(() => loadBoard($('boardStart')));
}
$('btnHome').addEventListener('click', pauseGame);
$('btnResume').addEventListener('click', resumeGame);
$('btnLeave').addEventListener('click', leaveToMenu);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

$('btnNext').addEventListener('click', () => {
  $('roundCard').hidden = true;
  game.nextRound();
});
$('btnAgain').addEventListener('click', startGame);
$('btnMenu').addEventListener('click', () => {
  $('overCard').hidden = true;
  game.stop();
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
  stage: $('stage'),
  dpad: $('dpad'),
  isGameActive: () => current === 'game',
  onMove: (dx, dy) => {
    if (!game.paused) game.tryMove(dx, dy);
  },
  onConfirm: () => {
    if (!$('pauseCard').hidden) resumeGame();
    else if (!$('roundCard').hidden) $('btnNext').click();
    else if (!$('overCard').hidden) $('btnAgain').click();
  },
  onEscape: () => {
    if (!$('pauseCard').hidden) resumeGame();
    else pauseGame();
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
