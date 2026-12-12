// הגדרות Firebase של הפרויקט.
//
// איך ממלאים:
//   Firebase Console -> Project settings -> Your apps -> Web app -> SDK setup and configuration
//   מעתיקים את הערכים לכאן.
//
// הערה: ה-apiKey של Firebase לצד לקוח אינו סוד. ההגנה האמיתית מגיעה מ-firestore.rules.
//
// כל עוד הערכים כאן הם "YOUR_...", המשחק פועל במצב מקומי: הניקוד נשמר רק בדפדפן הזה.

export const firebaseConfig = {
  apiKey: 'YOUR_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT_ID.firebasestorage.app',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: 'YOUR_APP_ID',
};

export const isConfigured = !String(firebaseConfig.apiKey).startsWith('YOUR_');
