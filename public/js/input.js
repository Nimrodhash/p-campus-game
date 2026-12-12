// קלט: מקלדת, החלקה על המגרש וכפתורי חצים על המסך.

const KEYS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
};

export function attachInput({ canvas, dpad, isGameActive, onMove, onConfirm }) {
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
    }
  });

  // החלקה: גרירה ארוכה מספיק מפעילה מהלך, ואפשר לשרשר כמה מהלכים בגרירה אחת.
  const STEP = 30;
  let ox = 0, oy = 0, active = false, moved = false, pid = null;

  canvas.addEventListener('pointerdown', (e) => {
    active = true; moved = false; pid = e.pointerId;
    ox = e.clientX; oy = e.clientY;
    try { canvas.setPointerCapture(pid); } catch (err) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== pid) return;
    const dx = e.clientX - ox, dy = e.clientY - oy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < STEP) return;
    moved = true;
    if (Math.abs(dx) > Math.abs(dy)) onMove(Math.sign(dx), 0);
    else onMove(0, Math.sign(dy));
    ox = e.clientX; oy = e.clientY;
  });
  const end = (e) => {
    if (!active || e.pointerId !== pid) return;
    active = false;
    // הקשה קצרה בנייד = קדימה (רוב התנועה היא כלפי מעלה)
    if (!moved && e.type === 'pointerup' && e.pointerType === 'touch') onMove(0, -1);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // כפתורי חצים על המסך, עם חזרה בלחיצה ממושכת
  let timer = null;
  const stop = () => { clearInterval(timer); timer = null; };
  dpad.querySelectorAll('button[data-dir]').forEach((btn) => {
    const [dx, dy] = btn.dataset.dir.split(',').map(Number);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onMove(dx, dy);
      stop();
      timer = setInterval(() => onMove(dx, dy), 170);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
  });
}
