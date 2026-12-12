// קלט: מקלדת, החלקה על המגרש וכפתורי חצים על המסך.
//
// עקרונות חוויית המגע:
//  - החלקה אחת = צעד אחד, בלי קשר לאורך ההחלקה (הצעד מופעל ברגע שחוצים את הסף, לתגובה מהירה).
//  - הקשה קצרה על המגרש = צעד קדימה.
//  - כפתורי החצים: הקשה = צעד אחד. חזרה אוטומטית רק אחרי לחיצה ממושכת באמת.

const KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};

const SWIPE_MIN = 20; // פיקסלים (CSS) להחלקה מוכרת
const TAP_MAX_MOVE = 10;
const TAP_MAX_MS = 260;
const HOLD_DELAY = 380; // כמה זמן להחזיק כפתור חץ לפני שמתחילה חזרה
const HOLD_REPEAT = 170;

export function attachInput({ stage, dpad, isGameActive, onMove, onConfirm, onEscape }) {
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (!isGameActive()) return;
    const d = KEYS[e.code];
    if (d) {
      e.preventDefault();
      if (!e.repeat) onMove(d[0], d[1]);
      return;
    }
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) onConfirm();
    } else if (e.code === 'Escape') {
      if (!e.repeat) onEscape();
    }
  });

  // החלקה והקשה על זירת המשחק (לא על חלונות שמעליה)
  let g = null; // { id, x, y, t, fired }

  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.overlay, button')) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), fired: false };
    try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id || g.fired) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
    g.fired = true; // צעד אחד בלבד לכל החלקה
    if (Math.abs(dx) > Math.abs(dy)) onMove(Math.sign(dx), 0);
    else onMove(0, Math.sign(dy));
  });

  const finish = (e) => {
    if (!g || e.pointerId !== g.id) return;
    const gesture = g;
    g = null;
    if (e.type !== 'pointerup' || gesture.fired || e.pointerType !== 'touch') return;
    const moved = Math.hypot(e.clientX - gesture.x, e.clientY - gesture.y);
    if (moved <= TAP_MAX_MOVE && performance.now() - gesture.t <= TAP_MAX_MS) onMove(0, -1);
  };
  stage.addEventListener('pointerup', finish);
  stage.addEventListener('pointercancel', finish);

  // כפתורי חצים: הקשה = צעד, החזקה ארוכה = חזרה
  let holdTimer = null, repeatTimer = null;
  const stop = () => {
    clearTimeout(holdTimer);
    clearInterval(repeatTimer);
    holdTimer = repeatTimer = null;
  };
  dpad.querySelectorAll('button[data-dir]').forEach((btn) => {
    const [dx, dy] = btn.dataset.dir.split(',').map(Number);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      stop();
      onMove(dx, dy);
      holdTimer = setTimeout(() => {
        repeatTimer = setInterval(() => onMove(dx, dy), HOLD_REPEAT);
      }, HOLD_DELAY);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  window.addEventListener('blur', stop);
}
