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

/** שומר ניקוד רק אם הוא שיא אישי. מחזיר { improved, best } */
export async function saveScore({ nickname, score, round }) {
  if (mode === 'local') {
    const list = localAll();
    const mine = list.find((x) => x.id === 'me');
    const prev = mine ? mine.score : 0;
    if (score <= prev) return { improved: false, best: prev };
    const entry = { id: 'me', nickname, score, round };
    localStorage.setItem(LOCAL_KEY, JSON.stringify([entry, ...list.filter((x) => x.id !== 'me')]));
    return { improved: true, best: score };
  }
  const { db, fs, uid } = await init();
  const ref = fs.doc(db, 'scores', uid);
  const snap = await fs.getDoc(ref);
  const prev = snap.exists() ? snap.data().score : 0;
  if (score <= prev) return { improved: false, best: prev };
  await fs.setDoc(ref, { nickname, score, round, updatedAt: fs.serverTimestamp() });
  return { improved: true, best: score };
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
