import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence,
  connectAuthEmulator,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { emulatorConfig, firebaseConfig } from './firebase-config';

export const USE_EMULATOR = import.meta.env.VITE_USE_EMULATOR === '1';

export const isConfigured = USE_EMULATOR || !!firebaseConfig.apiKey;

const app = initializeApp(USE_EMULATOR ? emulatorConfig : firebaseConfig);

// IndexedDB persistence keeps each person signed in inside the installed home-screen app.
// No popup/redirect resolver is loaded: email + password only.
export const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});

// Persistent local cache: taps made with no signal are saved and sync later.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});

if (USE_EMULATOR) {
  const host = location.hostname;
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8080);
}

export const HOUSEHOLD = 'households/navy';
