import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase web config. It is public by design: access is controlled by Auth plus the
 * Firestore rules, not by keeping these values secret. Filled in during SETUP.md step 1.
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

/** Config used against the local Emulator Suite (any "demo-" project id works offline). */
export const emulatorConfig: FirebaseOptions = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-navy.firebaseapp.com',
  projectId: 'demo-navy',
  appId: 'demo-app',
};
