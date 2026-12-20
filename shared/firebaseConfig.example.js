/**
 * Copy this file to `shared/firebaseConfig.js` and fill in your free
 * Firebase Spark Plan (Firestore) web app credentials and owner passcode.
 * (Kept out of git so your live database credentials stay private.)
 */
export const firebaseConfig = {
  enabled: false,
  apiKey: 'YOUR_FIREBASE_API_KEY',
  authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
  projectId: 'YOUR_PROJECT_ID',
  storageBucket: 'YOUR_PROJECT_ID.firebasestorage.app',
  messagingSenderId: 'YOUR_SENDER_ID',
  appId: 'YOUR_APP_ID',
};

export const OWNER_AUTH_CONFIG = {
  email: 'your-email@example.com',
  passcode: 'CHANGE-THIS-PASSCODE',
};

export const DEFAULT_APP_LIMITS = {
  dailyAssignmentLimit: 3,
  dailyPageLimit: 6,
};

export function isFirebaseConfigured() {
  return (
    firebaseConfig.enabled === true &&
    Boolean(firebaseConfig.projectId) &&
    !firebaseConfig.projectId.startsWith('YOUR_') &&
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.startsWith('YOUR_')
  );
}
