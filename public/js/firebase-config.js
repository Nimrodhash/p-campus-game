// הגדרות Firebase של הפרויקט.
//
// איך ממלאים:
//   Firebase Console -> Project settings -> Your apps -> Web app -> SDK setup and configuration
//   מעתיקים את הערכים לכאן.
//
// הערה: ה-apiKey של Firebase לצד לקוח אינו סוד. ההגנה האמיתית מגיעה מ-firestore.rules.
//
// אם הערכים כאן הם "YOUR_...", המשחק פועל במצב מקומי: הניקוד נשמר רק בדפדפן הזה.

export const firebaseConfig = {
  apiKey: 'AIzaSyC5ehx9G0BCU9bGSKqTPrATpVQvrdsaMw8',
  authDomain: 'p-campus-a17e3.firebaseapp.com',
  projectId: 'p-campus-a17e3',
  storageBucket: 'p-campus-a17e3.firebasestorage.app',
  messagingSenderId: '681974236528',
  appId: '1:681974236528:web:9ab889b44659b71e66fbb5',
};

export const isConfigured = !String(firebaseConfig.apiKey).startsWith('YOUR_');
