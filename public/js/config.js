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
const LANE_ORDER = [8, 4, 2, 7, 9, 3, 6, 10, 1];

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

export function activeLanes(round) {
  return LANE_ORDER.slice(0, Math.min(LANE_ORDER.length, 3 + round));
}

export function roundTime(round) {
  return Math.max(16, 34 - 2 * (round - 1));
}

export function freeStallCount(round) {
  if (round <= 1) return 4;
  if (round <= 3) return 3;
  return 2;
}

export function trafficSpeedFactor(round) {
  return Math.min(1 + 0.06 * (round - 1), 1.9);
}
