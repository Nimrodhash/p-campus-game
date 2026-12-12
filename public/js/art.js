// כל הגרפיקה של המשחק מצוירת בקוד: רכבים, מרצים, חניון ורקע. אין קבצי תמונה.
// רכבים ורקע מצוירים פעם אחת על canvas נסתר (ברזולוציה כפולה) ואז רק מועתקים בכל פריים.

import { T, COLS, W, H } from './config.js';

const S = 2; // כפל רזולוציה לספרייטים ולרקע

// ---------- עזרים ----------

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** מבהיר (amt>0) או מכהה (amt<0) צבע hex. מחזיר מחרוזת rgb. */
export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const target = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const mix = (c) => Math.round((target - c) * p + c);
  return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function polyRound(g, pts, r) {
  const n = pts.length;
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    if (i === 0) g.moveTo((p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
    g.arcTo(p1.x, p1.y, (p1.x + p2.x) / 2, (p1.y + p2.y) / 2, r);
  }
  g.closePath();
}

// ---------- רכבים ----------

// cf/cr = קצה קדמי/אחורי של חלונות התא, rf/rr = קצה קדמי/אחורי של הגג (כחלק מחצי אורך הרכב)
const TYPES = {
  sedan: { cf: 0.3, cr: -0.52, rf: 0.07, rr: -0.36 },
  hatch: { cf: 0.3, cr: -0.6, rf: 0.1, rr: -0.48 },
  suv: { cf: 0.34, cr: -0.72, rf: 0.17, rr: -0.6 },
  van: { cf: 0.42, cr: -0.84, rf: 0.32, rr: -0.76, boxy: true },
  sport: { cf: 0.14, cr: -0.4, rf: 0.0, rr: -0.27, low: true },
  warden: { cf: 0.3, cr: -0.52, rf: 0.07, rr: -0.36 },
};

function bodyPath(g, a, b, boxy) {
  if (boxy) {
    rr(g, -a, -b, a * 2, b * 2, 9);
    return;
  }
  g.beginPath();
  g.moveTo(-a + 10, -b);
  g.lineTo(a - 30, -b);
  g.bezierCurveTo(a - 14, -b, a - 2, -b * 0.82, a, -b * 0.42);
  g.lineTo(a, b * 0.42);
  g.bezierCurveTo(a - 2, b * 0.82, a - 14, b, a - 30, b);
  g.lineTo(-a + 10, b);
  g.quadraticCurveTo(-a, b, -a, b - 10);
  g.lineTo(-a, -b + 10);
  g.quadraticCurveTo(-a, -b, -a + 10, -b);
  g.closePath();
}

function drawCarBody(g, type, color, len, wid, opts) {
  const a = len / 2, b = wid / 2;
  const P = TYPES[type] || TYPES.sedan;

  // גלגלים (רק קצה שלהם בולט מהמרכב)
  g.fillStyle = '#0d0f14';
  for (const sx of [a * 0.56, -a * 0.6]) {
    for (const sy of [-1, 1]) {
      rr(g, sx - 8.5, sy * b - 3.6, 17, 7.2, 3);
      g.fill();
    }
  }

  // מרכב: תאורה סימטרית (קצוות כהים, מרכז בהיר) כדי שיראה טוב בכל כיוון סיבוב
  g.save();
  bodyPath(g, a, b, P.boxy);
  const gr = g.createLinearGradient(0, -b, 0, b);
  gr.addColorStop(0, shade(color, -0.3));
  gr.addColorStop(0.3, shade(color, 0.04));
  gr.addColorStop(0.5, shade(color, 0.2));
  gr.addColorStop(0.7, shade(color, 0.04));
  gr.addColorStop(1, shade(color, -0.3));
  g.fillStyle = gr;
  g.fill();
  g.lineWidth = 1.3;
  g.strokeStyle = 'rgba(0,0,0,.42)';
  g.stroke();
  g.clip();

  if (opts.stripe) {
    g.fillStyle = 'rgba(255,255,255,.9)';
    g.fillRect(-a, -b * 0.22, len, b * 0.15);
    g.fillRect(-a, b * 0.07, len, b * 0.15);
  }
  if (opts.warden) {
    g.fillStyle = '#1d5fd1';
    g.fillRect(P.cf * a, -b * 0.14, a - P.cf * a, b * 0.28);
    g.fillRect(-a, -b * 0.14, P.cr * a + a, b * 0.28);
  }

  // הצללת קצוות (חרטום וזנב)
  const lg = g.createLinearGradient(-a, 0, a, 0);
  lg.addColorStop(0, 'rgba(0,0,0,.26)');
  lg.addColorStop(0.16, 'rgba(0,0,0,0)');
  lg.addColorStop(0.86, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = lg;
  g.fillRect(-a - 2, -b - 2, len + 4, wid + 4);

  // קווי מכסה מנוע ותא מטען
  g.strokeStyle = 'rgba(0,0,0,.18)';
  g.lineWidth = 1;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(P.cf * a + 3, s * b * 0.66);
    g.quadraticCurveTo(a * 0.72, s * b * 0.6, a - 7, s * b * 0.34);
    g.stroke();
    g.beginPath();
    g.moveTo(P.cr * a - 3, s * b * 0.7);
    g.lineTo(-a + 9, s * b * 0.6);
    g.stroke();
  }
  // ברק על המכסה
  g.fillStyle = 'rgba(255,255,255,.17)';
  g.beginPath();
  g.ellipse(a * 0.66, 0, a * 0.2, b * 0.46, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.1)';
  g.beginPath();
  g.ellipse(-a * 0.74, 0, a * 0.1, b * 0.4, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // זכוכית התא
  const gp = [
    { x: P.cf * a, y: -b * 0.8 }, { x: P.cr * a, y: -b * 0.87 },
    { x: P.cr * a, y: b * 0.87 }, { x: P.cf * a, y: b * 0.8 },
  ];
  polyRound(g, gp, 7);
  const glass = g.createLinearGradient(P.cr * a, -b, P.cf * a, b);
  glass.addColorStop(0, '#223252');
  glass.addColorStop(1, '#0a101d');
  g.fillStyle = glass;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(0,0,0,.55)';
  g.stroke();
  g.save();
  polyRound(g, gp, 7);
  g.clip();
  g.fillStyle = 'rgba(160,205,255,.2)';
  g.beginPath();
  g.moveTo(P.cf * a - 1, -b);
  g.lineTo(P.cf * a - 11, -b);
  g.lineTo(P.cf * a - 1 - 8, b);
  g.lineTo(P.cf * a + 6, b);
  g.closePath();
  g.fill();
  g.restore();

  // גג
  const rp = [
    { x: P.rf * a, y: -b * 0.64 }, { x: P.rr * a, y: -b * 0.69 },
    { x: P.rr * a, y: b * 0.69 }, { x: P.rf * a, y: b * 0.64 },
  ];
  polyRound(g, rp, 6);
  const rg = g.createLinearGradient(0, -b, 0, b);
  rg.addColorStop(0, shade(color, -0.16));
  rg.addColorStop(0.5, shade(color, 0.26));
  rg.addColorStop(1, shade(color, -0.16));
  g.fillStyle = rg;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(0,0,0,.3)';
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.2)';
  rr(g, P.rr * a + 5, -b * 0.16, (P.rf - P.rr) * a - 10, b * 0.32, 3);
  g.fill();

  if (opts.warden) {
    const cx = ((P.rf + P.rr) / 2) * a;
    for (const [s, col] of [[-1, '#ff2b3d'], [1, '#2b7bff']]) {
      const gl = g.createRadialGradient(cx, s * b * 0.3, 0, cx, s * b * 0.3, 14);
      gl.addColorStop(0, col + 'cc');
      gl.addColorStop(1, col + '00');
      g.fillStyle = gl;
      g.fillRect(cx - 15, s * b * 0.3 - 15, 30, 30);
    }
    rr(g, cx - 2.6, -b * 0.62, 5.2, b * 0.62, 2);
    g.fillStyle = '#ff2b3d';
    g.fill();
    rr(g, cx - 2.6, 0, 5.2, b * 0.62, 2);
    g.fillStyle = '#2b7bff';
    g.fill();
  }
  if (type === 'sport') {
    g.fillStyle = '#101216';
    rr(g, -a + 1.5, -b * 0.92, 6.5, b * 1.84, 2);
    g.fill();
  }

  // מראות צד
  g.fillStyle = shade(color, -0.12);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(a * 0.27, s * (b + 1.6), 3.4, 2.3, 0, 0, Math.PI * 2);
    g.fill();
  }

  // פנסים קדמיים
  for (const s of [-1, 1]) {
    const hx = a - 3.5, hy = s * b * 0.62;
    const gl = g.createRadialGradient(hx + 3, hy, 0, hx + 3, hy, 13);
    gl.addColorStop(0, 'rgba(255,248,205,.6)');
    gl.addColorStop(1, 'rgba(255,248,205,0)');
    g.fillStyle = gl;
    g.fillRect(hx - 11, hy - 14, 28, 28);
    g.fillStyle = '#fffbe6';
    g.beginPath();
    g.ellipse(hx, hy, 4.3, 2.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  // פנסים אחוריים
  for (const s of [-1, 1]) {
    const ty = s * b * 0.62;
    const gl = g.createRadialGradient(-a, ty, 0, -a, ty, 11);
    gl.addColorStop(0, 'rgba(255,40,60,.5)');
    gl.addColorStop(1, 'rgba(255,40,60,0)');
    g.fillStyle = gl;
    g.fillRect(-a - 11, ty - 11, 22, 22);
    g.fillStyle = '#ee1530';
    rr(g, -a + 0.8, ty - 3.2, 3.8, 6.4, 1.6);
    g.fill();
  }
}

const spriteCache = new Map();

/** ספרייט רכב מוכן לציור: { canvas, w, h } (w,h בפיקסלים לוגיים) */
export function carSprite(type, color, len = 104, opts = {}) {
  const key = `${type}|${color}|${len}|${opts.stripe ? 1 : 0}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const wid = len * 0.43;
  const w = len + 28, h = wid + 30;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * S);
  c.height = Math.ceil(h * S);
  const g = c.getContext('2d');
  g.scale(S, S);
  g.translate(w / 2, h / 2);
  drawCarBody(g, type, color, len, wid, { ...opts, warden: type === 'warden' });
  s = { canvas: c, w, h, len, wid };
  spriteCache.set(key, s);
  return s;
}

export function drawSprite(ctx, s, x, y, angle = 0, scale = 1, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  if (scale !== 1) ctx.scale(scale, scale);
  if (alpha !== 1) ctx.globalAlpha = alpha;
  ctx.drawImage(s.canvas, -s.w / 2, -s.h / 2, s.w, s.h);
  ctx.restore();
}

export function drawShadow(ctx, x, y, angle, len, wid, k = 1) {
  ctx.save();
  ctx.translate(x + 3 * k, y + 5 * k);
  ctx.rotate(angle);
  for (const [grow, al] of [[6, 0.06], [3.5, 0.09], [1.2, 0.15]]) {
    ctx.fillStyle = `rgba(0,0,0,${al})`;
    rr(ctx, -len / 2 - grow, -wid / 2 - grow, len + grow * 2, wid + grow * 2, 11 + grow);
    ctx.fill();
  }
  ctx.restore();
}

// ---------- מרצים ----------

export const LECTURERS = [
  { jacket: '#7a5c3e', hair: '#dcdcdc', glasses: true, acc: 'brief' },
  { jacket: '#2f3e5c', hair: '#2a2a2a', glasses: false, acc: 'papers' },
  { jacket: '#6b2f3a', hair: '#8a5a2b', glasses: true, acc: 'coffee' },
  { jacket: '#3f5d45', hair: null, glasses: true, acc: 'brief' },
  { jacket: '#59606b', hair: '#f1f1f1', glasses: false, acc: 'laptop' },
];

/** מרצה במבט על, פונה ימינה כשdir=1 ושמאלה כשdir=-1. t = זמן להנפת הידיים. */
export function drawLecturer(g, x, y, dir, t, v, paused) {
  void paused;
  g.save();
  g.translate(x, y);
  g.scale(1.32, 1.32);
  // צל
  g.fillStyle = 'rgba(0,0,0,.22)';
  g.beginPath();
  g.ellipse(3, 5, 11, 17, 0, 0, Math.PI * 2);
  g.fill();
  g.scale(dir, 1);
  const sw = paused ? 0 : Math.sin(t * 8) * 5.5;
  const bob = paused ? 0 : Math.abs(Math.sin(t * 8)) * 0.8;
  g.translate(0, -bob);

  // תיק / אביזר בצד ימין של הדמות (למטה במסך)
  if (v.acc === 'brief') {
    g.fillStyle = '#5b3a1f';
    rr(g, -sw * 0.6 - 3, 14, 12, 8, 2);
    g.fill();
    g.strokeStyle = '#2d1c0d';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#c8a45a';
    g.fillRect(-sw * 0.6 + 1.5, 17, 3, 1.6);
  }
  // זרועות
  g.fillStyle = shadeRgb(v.jacket, -0.18);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * sw * 0.9, s * 12.5, 7, 3.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#e8b894';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(s * sw * 0.9 + 6.2, s * 12.5, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  // כוס קפה ביד
  if (v.acc === 'coffee') {
    const hx = -sw * 0.9 + 6.8, hy = -12.5;
    g.fillStyle = '#f4f1ea';
    g.beginPath();
    g.arc(hx + 1, hy, 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#6b3f1e';
    g.beginPath();
    g.arc(hx + 1, hy, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  // גוף
  const bg = g.createLinearGradient(0, -15, 0, 15);
  bg.addColorStop(0, shadeRgb(v.jacket, -0.22));
  bg.addColorStop(0.5, shadeRgb(v.jacket, 0.16));
  bg.addColorStop(1, shadeRgb(v.jacket, -0.22));
  g.fillStyle = bg;
  g.beginPath();
  g.ellipse(-1, 0, 8.5, 15.5, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.3)';
  g.lineWidth = 1;
  g.stroke();
  // מחשב נייד מתחת לזרוע / ניירות
  if (v.acc === 'laptop') {
    g.fillStyle = '#b9c0c9';
    rr(g, -4, -20, 15, 10, 2);
    g.fill();
    g.strokeStyle = '#6a717b';
    g.stroke();
  }
  if (v.acc === 'papers') {
    g.save();
    g.translate(7, 6);
    g.rotate(0.25);
    g.fillStyle = '#fff';
    g.fillRect(-4, -6, 9, 12);
    g.fillStyle = '#9aa';
    for (let i = -4; i <= 3; i += 2.5) g.fillRect(-2.5, i, 6, 0.9);
    g.restore();
  }
  // ראש
  g.fillStyle = '#e8b894';
  g.beginPath();
  g.arc(2, 0, 7.4, 0, Math.PI * 2);
  g.fill();
  if (v.hair) {
    g.fillStyle = v.hair;
    g.beginPath();
    g.ellipse(-1.6, 0, 5.4, 7.4, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.beginPath();
    g.ellipse(-2.6, -2.4, 2.6, 1.6, -0.4, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.beginPath();
    g.ellipse(0.5, -2, 2.6, 1.8, -0.5, 0, Math.PI * 2);
    g.fill();
  }
  if (v.glasses) {
    g.strokeStyle = '#1b1b1b';
    g.lineWidth = 1.2;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(6.6, s * 3, 1.7, 2.3, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  g.restore();
}

export const LECT_QUOTES = [
  'זה יהיה במבחן!', 'יש שאלות?', 'פתחו ספר', 'נמשיך בשבוע הבא',
  'מי רשום לקורס?', 'שקט בבקשה!', 'זה טריוויאלי', 'נחזור לזה בהמשך',
];
export const CAR_QUOTES = ['ביפ ביפ!', 'זוז כבר!', 'אני מאחר!', 'חנייה? חלום!', 'יאללה יאללה'];

/** בועת דיבור קטנה מעל נקודה (x,y). tail בתחתית. */
export function drawBubble(g, x, y, text, fade = 1) {
  g.save();
  g.globalAlpha = Math.max(0, Math.min(1, fade));
  g.font = '700 14px Rubik, "Segoe UI", Arial, sans-serif';
  g.direction = 'rtl';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = Math.ceil(g.measureText(text).width) + 16, h = 24;
  let bx = x - w / 2;
  bx = Math.max(3, Math.min(W - w - 3, bx));
  const by = y - h;
  g.fillStyle = 'rgba(0,0,0,.25)';
  rr(g, bx + 1.5, by + 3, w, h, 9);
  g.fill();
  g.fillStyle = '#fffdf2';
  rr(g, bx, by, w, h, 9);
  g.fill();
  g.beginPath();
  g.moveTo(x - 5, by + h - 0.5);
  g.lineTo(x + 1, by + h + 7);
  g.lineTo(x + 6, by + h - 0.5);
  g.closePath();
  g.fill();
  g.fillStyle = '#1b1f33';
  g.fillText(text, bx + w / 2, by + h / 2 + 1);
  g.restore();
}

function shadeRgb(hex, amt) {
  return shade(hex, amt);
}

// ---------- רקע ----------

const bgCache = new Map();
const vigCache = new Map();

/** רקע מוכן למפה (נשמר במטמון) */
export function getBackground(map) {
  let c = bgCache.get(map.id);
  if (!c) {
    c = buildBackground(map);
    bgCache.set(map.id, c);
  }
  return c;
}

/** מנקה מטמון, למשל אחרי שהגופן נטען ואפשר לצייר שלטים נכון */
export function resetBackgrounds() {
  bgCache.clear();
}

const FONT = 'Rubik, "Segoe UI", Arial, sans-serif';

export function buildBackground(map) {
  const th = map.theme, kinds = map.kinds;
  const c = document.createElement('canvas');
  c.width = W * S;
  c.height = H * S;
  const g = c.getContext('2d');
  g.scale(S, S);
  const rnd = mulberry32(map.seed);

  const last = kinds.length - 1;
  const rowTop = (r) => (r === 0 ? 0 : (r + 1) * T);
  const rowH = (r) => (r === 0 ? 2 * T : r === last ? T + 24 : T);
  const rowMid = (r) => rowTop(r) + rowH(r) / 2;

  g.fillStyle = th.asphalt[1];
  g.fillRect(0, 0, W, H);

  for (let r = 0; r < kinds.length; r++) {
    const y = rowTop(r), h = rowH(r), kind = kinds[r];
    if (kind === 'road') {
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, th.asphalt[0]);
      gr.addColorStop(0.5, th.asphalt[1]);
      gr.addColorStop(1, th.asphalt[0]);
      g.fillStyle = gr;
      g.fillRect(0, y, W, h);
    } else if (kind === 'stalls') {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, th.stallAsphalt[0]);
      gr.addColorStop(1, th.stallAsphalt[1]);
      g.fillStyle = gr;
      g.fillRect(0, 0, W, h);
    } else if (kind === 'path' && th.pathStyle === 'keys') {
      drawPianoKeys(g, y, h);
    } else if (kind === 'path' || kind === 'start') {
      drawPavers(g, y, h, kind === 'start', th, rnd);
    } else if (kind === 'safe') {
      drawGrass(g, y, h, th, rnd);
    }
  }

  // גרגירי אספלט וכתמי שמן
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * W, y = rnd() * H;
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.1)';
    g.fillRect(x, y, 1 + rnd() * 1.6, 1 + rnd() * 1.2);
  }
  for (let i = 0; i < 16; i++) {
    const x = rnd() * W, y = rnd() * H;
    const gl = g.createRadialGradient(x, y, 0, x, y, 20 + rnd() * 22);
    gl.addColorStop(0, 'rgba(0,0,0,.1)');
    gl.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gl;
    g.fillRect(x - 50, y - 50, 100, 100);
  }

  // פסי הפרדה בין נתיבים סמוכים ומדרכות בקצה הכביש
  for (let r = 1; r < kinds.length; r++) {
    const a = kinds[r - 1], b = kinds[r];
    const y = rowTop(r);
    if (a === 'road' && b === 'road') {
      g.strokeStyle = 'rgba(255,255,255,.62)';
      g.lineWidth = 2.6;
      g.setLineDash([20, 16]);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(W, y);
      g.stroke();
      g.setLineDash([]);
    } else if ((a === 'road' && b !== 'road' && b !== 'stalls') || (b === 'road' && a !== 'road' && a !== 'stalls')) {
      drawCurb(g, y, a === 'road' ? 1 : -1);
    }
  }
  g.fillStyle = 'rgba(255,255,255,.7)';
  g.fillRect(0, 2 * T - 2, W, 3);

  // שם החניון מצויר על האספלט בנתיב הראשון, כמו סימון כביש
  g.save();
  g.translate(W / 2, rowMid(1));
  g.scale(1, 0.78);
  g.font = `800 34px ${FONT}`;
  g.direction = 'rtl';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,.2)';
  g.fillText(map.name, 0, 0);
  g.restore();

  drawStallZone(g, rnd, th, map);

  // קישוט מדשאה לפי המפה
  const my = rowMid(5);
  if (th.deco === 'fountain') drawFountain(g, W / 2, my);
  if (th.deco === 'palms') for (const px of [74, 292, 500]) drawPalm(g, px, my, rnd);
  if (th.deco === 'notes') drawNotes(g, my, rnd);

  // מנורות בפינות שורת ההתחלה (ובמפת הלילה גם על המדשאה)
  for (const x of [22, W - 22]) drawLamp(g, x, rowTop(last) + T * 0.5);

  g.fillStyle = (() => {
    const light = g.createLinearGradient(0, 0, W, H);
    light.addColorStop(0, 'rgba(255,255,255,.07)');
    light.addColorStop(1, 'rgba(0,0,0,.1)');
    return light;
  })();
  g.fillRect(0, 0, W, H);

  if (th.tint) {
    const tg = g.createLinearGradient(0, 0, 0, H);
    for (const [stop, col] of th.tint) tg.addColorStop(stop, col);
    g.fillStyle = tg;
    g.fillRect(0, 0, W, H);
  }
  if (th.night) {
    // אורות רחוב: זוהר על הכביש ועמודי תאורה במדשאה
    g.save();
    g.globalCompositeOperation = 'screen';
    for (const lx of [60, 192, 324, 456, 560]) {
      for (const ly of [rowMid(2), rowMid(8)]) {
        const gl = g.createRadialGradient(lx, ly, 0, lx, ly, 70);
        gl.addColorStop(0, 'rgba(255,224,150,.2)');
        gl.addColorStop(1, 'rgba(255,224,150,0)');
        g.fillStyle = gl;
        g.fillRect(lx - 72, ly - 72, 144, 144);
      }
    }
    g.restore();
    for (const lx of [60, 288, 516]) drawLamp(g, lx, my);
  }
  return c;
}

function drawCurb(g, y, side) {
  const h = 7;
  const y0 = side === 1 ? y : y - h;
  const gr = g.createLinearGradient(0, y0, 0, y0 + h);
  gr.addColorStop(0, '#d7dbe0');
  gr.addColorStop(1, '#a9afb8');
  g.fillStyle = gr;
  g.fillRect(0, y0, W, h);
  g.fillStyle = 'rgba(0,0,0,.28)';
  g.fillRect(0, side === 1 ? y0 + h : y0 - 3, W, 3);
}

function drawPavers(g, y, h, start, th, rnd) {
  const base = start ? th.paverStart : th.paver;
  const bw = 32, bh = 16;
  for (let row = 0; row * bh < h; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -bw; x < W + bw; x += bw) {
      g.fillStyle = base[(Math.floor(x / bw) + row) % 2];
      g.fillRect(x + off, y + row * bh, bw, bh);
      g.fillStyle = `rgba(0,0,0,${0.02 + rnd() * 0.04})`;
      g.fillRect(x + off, y + row * bh, bw, bh);
    }
  }
  g.strokeStyle = 'rgba(60,50,40,.28)';
  g.lineWidth = 1;
  for (let row = 0; row * bh <= h; row++) {
    g.beginPath();
    g.moveTo(0, y + row * bh);
    g.lineTo(W, y + row * bh);
    g.stroke();
    const off = row % 2 ? bw / 2 : 0;
    for (let x = -bw; x < W + bw; x += bw) {
      g.beginPath();
      g.moveTo(x + off, y + row * bh);
      g.lineTo(x + off, y + (row + 1) * bh);
      g.stroke();
    }
  }
  if (start) {
    g.strokeStyle = 'rgba(255,210,63,.9)';
    g.lineWidth = 2.5;
    g.setLineDash([9, 7]);
    rr(g, 3.4 * T, y + 10, 2.2 * T, h - 20, 12);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(255,210,63,.18)';
    rr(g, 3.4 * T, y + 10, 2.2 * T, h - 20, 12);
    g.fill();
  }
}

/** שביל הולכי רגל בצורת קלידי פסנתר */
function drawPianoKeys(g, y, h) {
  const kw = 24;
  g.fillStyle = '#f2efe6';
  g.fillRect(0, y, W, h);
  const sh = g.createLinearGradient(0, y, 0, y + h);
  sh.addColorStop(0, 'rgba(0,0,0,.14)');
  sh.addColorStop(0.18, 'rgba(0,0,0,0)');
  sh.addColorStop(0.85, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,.2)');
  for (let i = 0, x = 0; x < W; x += kw, i++) {
    g.fillStyle = i % 2 ? '#ece8dc' : '#f6f3ea';
    g.fillRect(x, y, kw, h);
    g.fillStyle = 'rgba(0,0,0,.35)';
    g.fillRect(x + kw - 1, y, 1.4, h);
  }
  g.fillStyle = sh;
  g.fillRect(0, y, W, h);
  for (let i = 0, x = 0; x < W; x += kw, i++) {
    if (![0, 1, 3, 4, 5].includes(i % 7)) continue;
    const bx = x + kw - 7;
    const bg = g.createLinearGradient(0, y, 0, y + h * 0.6);
    bg.addColorStop(0, '#2a2a31');
    bg.addColorStop(1, '#0d0d11');
    g.fillStyle = 'rgba(0,0,0,.3)';
    rr(g, bx + 2, y + 2, 14, h * 0.6, 2);
    g.fill();
    g.fillStyle = bg;
    rr(g, bx, y, 14, h * 0.6, 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.12)';
    g.fillRect(bx + 2, y + 2, 3, h * 0.6 - 8);
  }
}

function drawGrass(g, y, h, th, rnd) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, th.grass[0]);
  gr.addColorStop(1, th.grass[1]);
  g.fillStyle = gr;
  g.fillRect(0, y, W, h);
  for (let i = 0; i < 520; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.09)' : 'rgba(0,40,0,.12)';
    g.fillRect(rnd() * W, y + rnd() * h, 1.2, 3 + rnd() * 3);
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = ['#fff', '#ffe27a', '#ffb3d1'][Math.floor(rnd() * 3)];
    g.beginPath();
    g.arc(rnd() * W, y + 8 + rnd() * (h - 16), 1.8, 0, Math.PI * 2);
    g.fill();
  }
  for (const bx of [28, 150, 430, 548]) bush(g, bx, y + 14 + rnd() * 6, 13 + rnd() * 5, rnd);
  for (const bx of [88, 232, 500]) bush(g, bx, y + h - 14 - rnd() * 6, 12 + rnd() * 5, rnd);
}

function bush(g, x, y, r, rnd) {
  g.fillStyle = 'rgba(0,0,0,.2)';
  g.beginPath();
  g.ellipse(x + 3, y + 5, r * 1.1, r * 0.8, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 5; i++) {
    const a = rnd() * 6.28, d = rnd() * r * 0.5;
    const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d, br = r * (0.62 + rnd() * 0.3);
    const gl = g.createRadialGradient(bx - br * 0.3, by - br * 0.3, 1, bx, by, br);
    gl.addColorStop(0, '#7fd18b');
    gl.addColorStop(1, '#2d7a3f');
    g.fillStyle = gl;
    g.beginPath();
    g.arc(bx, by, br, 0, Math.PI * 2);
    g.fill();
  }
}

function drawLamp(g, x, y) {
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.ellipse(x + 3, y + 5, 9, 7, 0, 0, Math.PI * 2);
  g.fill();
  const gl = g.createRadialGradient(x, y, 0, x, y, 26);
  gl.addColorStop(0, 'rgba(255,240,170,.38)');
  gl.addColorStop(1, 'rgba(255,240,170,0)');
  g.fillStyle = gl;
  g.fillRect(x - 28, y - 28, 56, 56);
  g.fillStyle = '#4a4f59';
  g.beginPath();
  g.arc(x, y, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#fff3b0';
  g.beginPath();
  g.arc(x, y, 3.2, 0, Math.PI * 2);
  g.fill();
}

function drawFountain(g, x, y) {
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.ellipse(x + 3, y + 5, 27, 22, 0, 0, Math.PI * 2);
  g.fill();
  const rim = g.createLinearGradient(x - 26, y - 26, x + 26, y + 26);
  rim.addColorStop(0, '#e6e8ec');
  rim.addColorStop(1, '#9aa0aa');
  g.fillStyle = rim;
  g.beginPath();
  g.arc(x, y, 25, 0, Math.PI * 2);
  g.fill();
  const water = g.createRadialGradient(x - 6, y - 6, 2, x, y, 20);
  water.addColorStop(0, '#bfeaff');
  water.addColorStop(1, '#3b8fd0');
  g.fillStyle = water;
  g.beginPath();
  g.arc(x, y, 20, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 1.4;
  for (const r of [8, 13, 17]) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(x, y, 3.4, 0, Math.PI * 2);
  g.fill();
}

function drawPalm(g, x, y, rnd) {
  g.fillStyle = 'rgba(0,0,0,.22)';
  g.beginPath();
  g.ellipse(x + 4, y + 6, 26, 20, 0, 0, Math.PI * 2);
  g.fill();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd() * 0.2;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    const lg = g.createLinearGradient(0, 0, 28, 0);
    lg.addColorStop(0, '#2d7a3f');
    lg.addColorStop(1, '#7fd18b');
    g.fillStyle = lg;
    g.beginPath();
    g.ellipse(15, 0, 15, 4.6, 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(0,50,0,.35)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(2, 0);
    g.lineTo(28, 0);
    g.stroke();
    g.restore();
  }
  g.fillStyle = '#7a5530';
  g.beginPath();
  g.arc(x, y, 4.5, 0, Math.PI * 2);
  g.fill();
}

function drawNotes(g, y, rnd) {
  const glyphs = ['♪', '♫', '♩', '♬'];
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.direction = 'ltr';
  for (let i = 0; i < 12; i++) {
    const x = 24 + (i / 11) * (W - 48) + (rnd() - 0.5) * 20;
    const yy = y + (rnd() - 0.5) * 26;
    g.save();
    g.translate(x, yy);
    g.rotate((rnd() - 0.5) * 0.6);
    g.font = `${20 + Math.floor(rnd() * 8)}px "Segoe UI Symbol","Noto Sans Symbols",sans-serif`;
    g.fillStyle = i % 3 === 0 ? 'rgba(255,122,217,.7)' : 'rgba(255,255,255,.55)';
    g.fillText(glyphs[Math.floor(rnd() * 4)], 0, 0);
    g.restore();
  }
}

function drawStallZone(g, rnd, th, map) {
  // גדר חיה וגינה בראש החניון
  const hg = g.createLinearGradient(0, 0, 0, 0.42 * T);
  hg.addColorStop(0, th.hedge[0]);
  hg.addColorStop(1, th.hedge[1]);
  g.fillStyle = hg;
  g.fillRect(0, 0, W, 0.42 * T);
  for (let x = 6; x < W; x += 21) bush(g, x, 11 + rnd() * 6, 11 + rnd() * 3, rnd);
  g.fillStyle = '#d3d7dd';
  g.fillRect(0, 0.42 * T, W, 7);
  g.fillStyle = 'rgba(0,0,0,.3)';
  g.fillRect(0, 0.42 * T + 7, W, 3);

  // שלט שם החניון
  g.font = `800 14px ${FONT}`;
  g.direction = 'rtl';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tw = Math.ceil(g.measureText(map.name).width) + 30;
  const sx = W / 2 - tw / 2 - 40;
  g.fillStyle = 'rgba(0,0,0,.35)';
  rr(g, sx + 2, 4, tw, 22, 6);
  g.fill();
  g.fillStyle = th.sign.bg;
  rr(g, sx, 2, tw, 22, 6);
  g.fill();
  g.strokeStyle = th.sign.trim;
  g.lineWidth = 2;
  rr(g, sx + 1.5, 3.5, tw - 3, 19, 5);
  g.stroke();
  g.fillStyle = th.sign.fg;
  g.fillText(map.name, sx + tw / 2, 14);

  // שלט LED "פנויות: 0". בדיחה פנימית של כל נהג בקמפוס
  const lx = W - 118;
  g.fillStyle = 'rgba(0,0,0,.4)';
  rr(g, lx + 2, 4, 104, 22, 4);
  g.fill();
  g.fillStyle = '#140707';
  rr(g, lx, 2, 104, 22, 4);
  g.fill();
  g.strokeStyle = '#555a63';
  g.lineWidth = 1.5;
  rr(g, lx + 0.8, 2.8, 102.4, 20.4, 3.5);
  g.stroke();
  g.save();
  g.shadowColor = '#ff2a2a';
  g.shadowBlur = 6;
  g.fillStyle = '#ff4a3d';
  g.font = `700 12px ${FONT}`;
  g.fillText('פנויות: 0', lx + 52, 14);
  g.restore();

  // קווי חניות ובולמי גלגל
  g.strokeStyle = th.line;
  g.lineWidth = 3;
  for (let c = 0; c <= COLS; c++) {
    g.beginPath();
    g.moveTo(c * T, 0.55 * T);
    g.lineTo(c * T, 2 * T - 2);
    g.stroke();
  }
  for (let c = 0; c < COLS; c++) {
    const x = c * T;
    g.fillStyle = '#7c838e';
    rr(g, x + 15, 0.58 * T, T - 30, 7, 3);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(x + 18, 0.58 * T + 1, T - 36, 1.6);
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.font = '700 11px sans-serif';
    g.direction = 'ltr';
    g.fillText(String(c + 1), x + T / 2, 1.88 * T);
  }
}

/** שכבת עומק כהה בקצוות, מצוירת מעל הכול. strength = עוצמה. */
export function getVignette(strength = 0.42) {
  let c = vigCache.get(strength);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, H * 0.78);
  gr.addColorStop(0, 'rgba(8,10,20,0)');
  gr.addColorStop(1, `rgba(8,10,20,${strength})`);
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  vigCache.set(strength, c);
  return c;
}
