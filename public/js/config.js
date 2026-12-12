// קבועים משותפים של המשחק: גודל משבצת, מבנה המגרש וקצב הקושי.

export const T = 64; // גודל משבצת בפיקסלים לוגיים
export const COLS = 9; // מספר עמודות (גם מספר החניות בשורה העליונה)
export const START_ROW = 11; // שורת ההתחלה (תחתונה)
export const START_COL = 4;
export const MAX_FINES = 3;

// שורה 0 = חניות. הן עמוקות פי 2 ממשבצת רגילה כדי שרכב שלם ייכנס בהן.
export const W = COLS * T;
export const H = 13 * T + 24; // 24 פיקסלים נוספים מתחת לשורת ההתחלה כדי שהרכב לא ייחתך

// ---------- המפות (חניונים בבר-אילן) ----------
// בכל מפה פריסת נתיבים שונה וערכת עיצוב שונה. מפות מתחלפות לפי מספר הסיבוב.
// שורה 0 = חניות, שורה 5 = מדשאה בטוחה (שם נמצא הקפה), שורה 11 = התחלה.
// kinds: סוג כל שורה. dirs: כיוון תנועה (1 ימינה, -1 שמאלה). order: סדר הפעלת הנתיבים לפי סיבוב.

export const MAPS = [
  {
    id: 'wohl',
    name: 'חניון וואהל',
    kinds: ['stalls', 'road', 'road', 'path', 'road', 'safe', 'road', 'path', 'road', 'road', 'road', 'start'],
    dirs: { 1: -1, 2: 1, 3: 1, 4: -1, 6: 1, 7: -1, 8: -1, 9: 1, 10: -1 },
    order: [8, 7, 4, 2, 9, 3, 6, 10, 1],
    seed: 11,
    theme: {
      asphalt: ['#3d424c', '#383d46'], stallAsphalt: ['#444a55', '#3a404a'],
      paver: ['#d3cabb', '#ddd5c7'], paverStart: ['#b9b2a4', '#c4bdae'],
      grass: ['#4f9f5c', '#3f8a4d'], hedge: ['#2c6a3d', '#3f8a4d'],
      line: 'rgba(255,255,255,.88)', sign: { bg: '#0f4c9a', fg: '#ffffff', trim: '#ffd23f' },
      deco: 'fountain', pathStyle: 'pavers', tint: null, night: false, vignette: 0.42,
    },
  },
  {
    id: 'yehudit',
    name: 'חניון יהודית',
    kinds: ['stalls', 'road', 'path', 'road', 'road', 'safe', 'road', 'road', 'path', 'road', 'road', 'start'],
    dirs: { 1: 1, 2: -1, 3: -1, 4: 1, 6: -1, 7: 1, 8: 1, 9: -1, 10: 1 },
    order: [9, 8, 6, 3, 4, 10, 2, 7, 1],
    seed: 22,
    theme: {
      asphalt: ['#4a4341', '#433c3b'], stallAsphalt: ['#50484a', '#463f41'],
      paver: ['#c9a98a', '#d6b898'], paverStart: ['#b5967a', '#c0a186'],
      grass: ['#5aa04e', '#468a3e'], hedge: ['#2f6b34', '#44904a'],
      line: 'rgba(255,226,140,.92)', sign: { bg: '#7a3b0c', fg: '#fff3d6', trim: '#ffd27a' },
      deco: 'palms', pathStyle: 'pavers',
      tint: [[0, 'rgba(255,178,90,.22)'], [0.55, 'rgba(255,120,80,.08)'], [1, 'rgba(90,30,110,.24)']],
      night: false, vignette: 0.46,
    },
  },
  {
    id: 'music',
    name: 'חניון מוזיקה',
    kinds: ['stalls', 'road', 'road', 'road', 'path', 'safe', 'path', 'road', 'road', 'road', 'road', 'start'],
    dirs: { 1: 1, 2: -1, 3: 1, 4: -1, 6: 1, 7: -1, 8: 1, 9: -1, 10: 1 },
    order: [8, 6, 9, 4, 3, 7, 2, 10, 1],
    seed: 33,
    theme: {
      asphalt: ['#2d3342', '#272c3a'], stallAsphalt: ['#323849', '#2a3040'],
      paver: ['#6e7385', '#787d90'], paverStart: ['#5d6275', '#686d80'],
      grass: ['#2f6a56', '#265a49'], hedge: ['#1f4f43', '#2f7a64'],
      line: 'rgba(170,230,255,.92)', sign: { bg: '#1b2a6b', fg: '#ffffff', trim: '#ff7ad9' },
      deco: 'notes', pathStyle: 'keys',
      tint: [[0, 'rgba(10,20,70,.46)'], [1, 'rgba(6,10,40,.52)']],
      night: true, vignette: 0.58,
    },
  },
];

export const mapForRound = (round) => MAPS[(round - 1) % MAPS.length];

export const PLAYER_COLOR = '#ff5a36';
export const CAR_COLORS = [
  '#2a9d8f', '#3a6ea5', '#8d6bd1', '#f1c40f', '#e9ecef',
  '#2b2d42', '#52b788', '#ff6fb5', '#9aa5b1', '#6ec6ff', '#c9a227',
];
export const CAR_TYPES = ['sedan', 'hatch', 'suv', 'van', 'sport'];

export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// מרכז שורה בציר Y (בפיקסלים). שורה 0 היא אזור החניות ולכן יוצאת דופן.
export function rowY(r) {
  if (r <= 0) return 1.25 * T;
  if (r < 1) return lerp(1.25 * T, 2.5 * T, r);
  return (r + 1.5) * T;
}

// ---------- עקומת קושי ----------
// שלושת הסיבובים הראשונים מתונים בכוונה: מעט נתיבים, תנועה איטית, הרבה חניות וזמן נדיב.

export function activeLanes(round, map) {
  return map.order.slice(0, Math.min(map.order.length, round + 2));
}

export function roundTime(round) {
  if (round <= 3) return [45, 40, 37][round - 1];
  return Math.max(16, 34 - 2 * (round - 4));
}

export function freeStallCount(round) {
  if (round <= 4) return [6, 5, 4, 3][round - 1];
  return 2;
}

export function trafficSpeedFactor(round) {
  if (round <= 3) return [0.62, 0.78, 0.92][round - 1];
  return Math.min(1 + 0.07 * (round - 4), 1.9);
}

/** כמה מכוניות בנתיב */
export function carsPerLane(round) {
  if (round <= 2) return 2;
  if (round <= 5) return 3;
  return Math.random() < 0.5 ? 4 : 3;
}

/** כמה סלחני גודל אזור הפגיעה (קטן יותר = קל יותר) */
export function hitScale(round) {
  return [0.84, 0.9, 0.95][round - 1] || 1;
}

/** אזהרות חינם (פגיעה בלי קנס) בכל סיבוב */
export function freeHits(round) {
  return round <= 2 ? 1 : 0;
}

/** שניות עד גניבת החנייה הראשונה, וטווח המרווח בין גניבות. בסיבוב 1 אין גניבות. */
export function stealPlan(round) {
  if (round <= 1) return null;
  if (round === 2) return { first: [9, 12], gap: [10, 14] };
  if (round === 3) return { first: [7, 10], gap: [8, 12] };
  const k = Math.max(0.55, 1 - 0.05 * (round - 4));
  return { first: [5 * k, 7 * k], gap: [5 * k, 9 * k] };
}

export const COFFEE_SECONDS = 3;
export const COFFEE_POINTS = 50;
export const coffeeCount = (round) => (round <= 3 ? 2 : 1);

export const ROUND_NAMES = {
  1: 'יום פתוח',
  2: 'שבוע הרשמה',
  3: 'תקופת מבחנים',
  4: 'מועד ב׳',
  5: 'יום גשום',
  6: 'עומס סוף סמסטר',
};
export const roundName = (r) => ROUND_NAMES[r] || 'מצב דוקטורט';

export const ROUND_HINTS = {
  1: 'חניון וואהל, 7:55 בבוקר. השלט למעלה סופר פנויות, וגם כשהוא אומר מעט, אנחנו מאמינים בך. הגע ל-P הכחול, ושים לב למרצים ולקפה ☕.',
  2: 'חניון יהודית. סטודנטים גונבים חניות: כשה-P נהיה אדום, מישהו עומד לתפוס אותו, אז תמהר.',
  3: 'חניון מוזיקה, בלילה. שבילי הקלידים מלאים במרצים, והקפה ☕ עדיין נותן עוד זמן.',
};
