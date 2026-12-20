export const firebaseConfig: {
  enabled: boolean;
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
};

export const OWNER_AUTH_CONFIG: {
  email: string;
  passcode: string;
};

export const DEFAULT_APP_LIMITS: {
  dailyAssignmentLimit: number;
  dailyPageLimit: number;
};

export function isFirebaseConfigured(): boolean;
