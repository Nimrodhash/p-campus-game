// אפקטי קול קצרים שנוצרים בקוד (WebAudio), בלי קבצי שמע.

let ctx = null;
let muted = false;
try {
  muted = localStorage.getItem('pc_muted') === '1';
} catch (e) {
  /* אחסון לא זמין, ממשיכים */
}

function ac() {
  if (muted) return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'sine', vol = 0.12, slideTo = null) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  move() {
    tone(420, 0, 0.06, 'triangle', 0.05, 560);
  },
  bump() {
    tone(150, 0, 0.09, 'square', 0.06, 100);
  },
  park() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.22, 'triangle', 0.13));
  },
  hit() {
    tone(220, 0, 0.28, 'sawtooth', 0.12, 90);
    tone(330, 0.02, 0.22, 'square', 0.07, 120);
  },
  honk() {
    tone(392, 0, 0.12, 'square', 0.06);
    tone(392, 0.16, 0.12, 'square', 0.06);
  },
  tick() {
    tone(900, 0, 0.05, 'square', 0.04);
  },
  warn() {
    tone(660, 0, 0.1, 'square', 0.06);
    tone(440, 0.12, 0.14, 'square', 0.06);
  },
  over() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.3, 'triangle', 0.13));
  },
  coffee() {
    [660, 880].forEach((f, i) => tone(f, i * 0.07, 0.14, 'sine', 0.12));
  },
  isMuted: () => muted,
  setMuted(v) {
    muted = v;
    try {
      localStorage.setItem('pc_muted', v ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  },
};

/** רטט קצר בנייד (בדפדפנים שתומכים). לא תלוי בהשתקה. */
export function haptic(pattern) {
  try {
    if (navigator.vibrate) navigator.vibrate(pattern);
  } catch (e) {
    /* ignore */
  }
}
