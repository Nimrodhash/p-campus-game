// קבועים משותפים של המשחק: גודל משבצת, מבנה המגרש וקצב הקושי.

export const T = 64; // גודל משבצת בפיקסלים לוגיים
export const COLS = 9; // מספר עמודות (גם מספר החניות בשורה העליונה)
export const START_ROW = 11; // שורת ההתחלה (תחתונה)
export const START_COL = 4;
export const MAX_FINES = 3;

// שורה 0 = חניות. הן עמוקות פי 2 ממשבצת רגילה כדי שרכב שלם ייכנס בהן.
export const W = COLS * T;
export const H = 13 * T + 24; // 24 פיקסלים נוספים מתחת לשורת ההתחלה כדי שהרכב לא ייחתך

// סוג כל שורה, מלמעלה למטה
export const ROW_KIND = [
  'stalls', // 0
  'road', // 1
  'road', // 2
  'path', // 3  שביל הולכי רגל (מרצים)
  'road', // 4
  'safe', // 5  מדשאה, אזור בטוח
  'road', // 6
  'path', // 7
  'road', // 8
  'road', // 9
  'road', // 10
  'start', // 11
];

// כיוון תנועה בכל שורה (1 = ימינה, -1 = שמאלה)
export const ROW_DIR = { 1: -1, 2: 1, 3: 1, 4: -1, 6: 1, 7: -1, 8: -1, 9: 1, 10: -1 };

// סדר הפעלת הנתיבים: בסיבוב 1 פעילים הראשונים, ובכל סיבוב נוסף נתיב
const LANE_ORDER = [8, 7, 4, 2, 9, 3, 6, 10, 1];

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

export function activeLanes(round) {
  return LANE_ORDER.slice(0, Math.min(LANE_ORDER.length, round + 2));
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
  1: 'ברוכים הבאים ליום הפתוח! הגע לשלט P כחול. המרצים חוצים בלי להסתכל, וקפה ☕ במדשאה מוסיף זמן.',
  2: 'שבוע הרשמה: סטודנטים גונבים חניות. כשה-P נהיה אדום, מישהו עומד לתפוס אותו, אז תמהר.',
  3: 'תקופת מבחנים: יותר תנועה בכבישים. אפשר לאסוף קפה ☕ כדי לקנות עוד זמן.',
};
