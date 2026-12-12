<div dir="rtl" align="right">

# הקמה ופרסום

מסמך זה מיועד למי שרוצה להריץ עותק משלו של המשחק או לפרסם אותו בפרויקט Firebase משלו.

## הרצה מקומית

```bash
python3 -m http.server 8080 --directory public
```

ואז לפתוח http://localhost:8080. ES modules לא עובדים מ-`file://`, ולכן צריך שרת.
בלי הגדרות Firebase אמיתיות המשחק עובד במצב מקומי, והלוח נשמר רק ב-localStorage של הדפדפן.
כתובת עם `?debug` חושפת את `window.__pc.game` לבדיקות בקונסולה.

## חיבור ל-Firebase

1. ב-Firebase Console, בתפריט Authentication, להפעיל את הספק **Anonymous**.
2. ליצור **Firestore Database** במצב Production, ולהדביק ב-Rules את התוכן של [`firestore.rules`](../firestore.rules).
3. בהגדרות הפרויקט להוסיף Web App ולהעתיק את `firebaseConfig` לקובץ `public/js/firebase-config.js`. ה-`apiKey` בצד לקוח אינו סוד, ההגנה היא כללי האבטחה.
4. לפרסם ב-Hosting (ראו למטה).

## פרסום

- ידני: `firebase deploy --only hosting`
- אוטומטי: ב-GitHub Actions ([`deploy.yml`](../.github/workflows/deploy.yml)) כל push ל-`main` מפרסם את `public/` ל-Hosting. נדרשים שני סודות בריפו: `FIREBASE_SERVICE_ACCOUNT` (JSON של חשבון שירות) ו-`FIREBASE_PROJECT_ID`.
- כללי Firestore מתפרסמים ידנית ב-Console, כי לחשבון השירות אין הרשאה לפרסם אותם. אחרי כל שינוי ב-`firestore.rules` צריך להדביק אותם שם מחדש.

> מפתחות של חשבון שירות וקבצי `.env` לא נכנסים למאגר.

</div>
