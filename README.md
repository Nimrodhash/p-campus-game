# P בקמפוס

משחק הומוריסטי על חיפוש חנייה בקמפוס. מגיעים לחנייה פנויה לפני שהזמן נגמר, מתחמקים מרכבים ומרצים, ועולים בלוח המובילים המשותף.

- **משחק:** https://p-campus-a17e3.web.app
- **פרויקט לימודי:** נבנה עם Claude Code, GitHub ו-Firebase.

## איך משחקים
- חצים או WASD במחשב, החלקה או חצים על המסך בנייד.
- מגיעים לשלט P הכחול. כשהוא נהיה אדום, מישהו עומד לגנוב אותו.
- פגיעה ברכב או במרצה, או נגמר הזמן, היא קנס. אחרי 3 קנסות המשחק נגמר.
- קפה ☕ במדשאה מוסיף 3 שניות ו-50 נקודות.
- ניקוד: (100 + 10 × שניות שנותרו) × מספר הסיבוב.
- שלוש מפות מתחלפות: חניון וואהל, חניון יהודית וחניון מוזיקה.
- כל כינוי שייך למי שתפס אותו ראשון.

## טכנולוגיה
HTML, CSS ו-JavaScript בלבד, בלי build. גרפיקה מצוירת בקוד על canvas.
Firebase Authentication (אנונימי), Cloud Firestore ו-Firebase Hosting.
התכנון המלא ב-[PRD.md](PRD.md), והנחיות לסוכן ב-[CLAUDE.md](CLAUDE.md).

## הרצה מקומית
```bash
python3 -m http.server 8080 --directory public
```
ואז לפתוח http://localhost:8080. בלי הגדרות Firebase המשחק עובד במצב מקומי, והלוח נשמר רק בדפדפן.

## חיבור ל-Firebase
1. ב-Firebase Console: Authentication, להפעיל **Anonymous**.
2. ליצור **Firestore Database** (מצב Production) ולפרסם את `firestore.rules`.
3. בהגדרות הפרויקט להוסיף Web App ולהעתיק את `firebaseConfig` לקובץ `public/js/firebase-config.js`.
4. Hosting: `firebase deploy`, או פריסה אוטומטית עם GitHub Actions (ראו `.github/workflows/deploy.yml`).

## פרטיות
נשמרים רק כינוי, ניקוד וסיבוב. אין אימייל, שם אמיתי, מיקום או אנליטיקס.

## מבנה
```
public/            קובצי המשחק (נפרסים ל-Hosting)
firebase.json      הגדרות Hosting ו-Firestore
firestore.rules    כללי אבטחה
PRD.md             תכנון
CLAUDE.md          הנחיות קבועות לסוכן
```
