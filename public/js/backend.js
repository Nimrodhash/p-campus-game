// שכבת הנתונים: Firebase (הזדהות אנונימית + Firestore) או מצב מקומי כשאין הגדרות.
// ה-SDK נטען בעת הצורך בלבד, כדי שהמשחק יעבוד גם בלי חיבור ל-Firebase.

import { firebaseConfig, isConfigured } from './firebase-config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';
export const mode = isConfigured ? 'firebase' : 'local';

let fb = null;
let initPromise = null;

function init() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const [appM, authM, fsM] = await Promise.all([
      import(SDK + 'firebase-app.js'),
      import(SDK + 'firebase-auth.js'),
      import(SDK + 'firebase-firestore.js'),
    ]);
    const app = appM.initializeApp(firebaseConfig);
    const auth = authM.getAuth(app);
    const db = fsM.getFirestore(app);
    const cred = await authM.signInAnonymously(auth);
    fb = { db, fs: fsM, uid: cred.user.uid };
    return fb;
  })();
  initPromise.catch(() => {
    initPromise = null; // מאפשר ניסיון חוזר
  });
  return initPromise;
}

/** מחממים את ההתחברות ברקע. לא זורק שגיאה. */
export function warmUp() {
  if (mode === 'firebase') init().catch(() => {});
}

// ---------- מצב מקומי ----------
const LOCAL_KEY = 'pc_local_scores';

function localAll() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY)) || [];
  } catch (e) {
    return [];
  }
}

// ---------- ממשק ציבורי ----------

/** מפתח הכינוי הנעול: אותיות קטנות */
export const nickKey = (nickname) => nickname.toLowerCase();

/**
 * תופס כינוי. כינוי שנתפס על ידי משתמש אחד לא זמין לאף אחד אחר.
 * מחזיר { ok: true } או { ok: false, reason: 'taken' | 'denied' }.
 */
export async function claimNickname(nickname) {
  if (mode === 'local') return { ok: true };
  const { db, fs, uid } = await init();
  const ref = fs.doc(db, 'nicknames', nickKey(nickname));
  let snap;
  try {
    snap = await fs.getDoc(ref);
  } catch (e) {
    // לא קריאה תקינה: זו לא "תפוס", זו בעיית הרשאות/רשת
    if (e && e.code === 'permission-denied') return { ok: false, reason: 'denied' };
    throw e;
  }
  if (snap.exists()) {
    return snap.data().uid === uid ? { ok: true } : { ok: false, reason: 'taken' };
  }
  try {
    await fs.setDoc(ref, { uid, nickname, createdAt: fs.serverTimestamp() });
    return { ok: true };
  } catch (e) {
    if (e && e.code === 'permission-denied') {
      // אולי מישהו תפס ברגע זה (תפוס), ואולי הכללים לא מאפשרים יצירה (denied)
      try {
        const again = await fs.getDoc(ref);
        if (again.exists() && again.data().uid !== uid) return { ok: false, reason: 'taken' };
      } catch (e2) { /* ignore */ }
      return { ok: false, reason: 'denied' };
    }
    throw e;
  }
}

/** משחרר כינוי ישן של המשתמש עצמו, כשהוא עובר לכינוי חדש. לא זורק שגיאה. */
export async function releaseNickname(nickname) {
  if (mode === 'local') return;
  try {
    const { db, fs } = await init();
    await fs.deleteDoc(fs.doc(db, 'nicknames', nickKey(nickname)));
  } catch (e) {
    /* לא קריטי */
  }
}

/**
 * שומר ניקוד אם הוא שיא אישי, ומעדכן כינוי אם הוא השתנה.
 * מחזיר { improved, best }.
 */
export async function saveScore({ nickname, score, round }) {
  if (mode === 'local') {
    const list = localAll();
    const mine = list.find((x) => x.id === 'me');
    const prev = mine ? mine.score : 0;
    const renamed = !!mine && mine.nickname !== nickname;
    if (score <= prev && !renamed) return { improved: false, best: prev };
    const best = Math.max(prev, score);
    const entry = { id: 'me', nickname, score: best, round: score > prev ? round : mine.round };
    localStorage.setItem(LOCAL_KEY, JSON.stringify([entry, ...list.filter((x) => x.id !== 'me')]));
    return { improved: score > prev, best };
  }
  const { db, fs, uid } = await init();
  const ref = fs.doc(db, 'scores', uid);
  const snap = await fs.getDoc(ref);
  const prev = snap.exists() ? snap.data() : null;
  const prevScore = prev ? prev.score : 0;
  const renamed = !!prev && prev.nickname !== nickname;
  if (score <= prevScore && !renamed) return { improved: false, best: prevScore };
  const best = Math.max(score, prevScore);
  await fs.setDoc(ref, {
    nickname,
    score: best,
    round: score > prevScore ? round : prev.round,
    updatedAt: fs.serverTimestamp(),
  });
  return { improved: score > prevScore, best };
}

/** מחזיר את n המובילים: [{ nickname, score, round, isMe }] */
export async function getTop(n = 10) {
  if (mode === 'local') {
    return localAll()
      .sort((a, b) => b.score - a.score)
      .slice(0, n)
      .map((x) => ({ nickname: x.nickname, score: x.score, round: x.round, isMe: true }));
  }
  const { db, fs, uid } = await init();
  const q = fs.query(fs.collection(db, 'scores'), fs.orderBy('score', 'desc'), fs.limit(n));
  const snap = await fs.getDocs(q);
  return snap.docs.map((d) => {
    const v = d.data();
    return { nickname: String(v.nickname), score: v.score, round: v.round, isMe: d.id === uid };
  });
}
