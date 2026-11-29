import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase web config. It is public by design: access is controlled by Auth plus the
 * Firestore rules, not by keeping these values secret. Filled in during SETUP.md step 1.
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyDTYZyL8lcRB8MWyzgXjyEYWDvXvPehrpg',
  authDomain: 'navy-tracker-525cf.firebaseapp.com',
  projectId: 'navy-tracker-525cf',
  storageBucket: 'navy-tracker-525cf.firebasestorage.app',
  messagingSenderId: '986423131232',
  appId: '1:986423131232:web:61aac8423b2b0269151705',
};

/** Config used against the local Emulator Suite (any "demo-" project id works offline). */
export const emulatorConfig: FirebaseOptions = {
  apiKey: 'demo-api-key',
  authDomain: 'demo-navy.firebaseapp.com',
  projectId: 'demo-navy',
  appId: 'demo-app',
};
