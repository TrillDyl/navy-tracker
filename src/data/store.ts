import { computed, effect, signal, untracked } from '@preact/signals';
import { onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
  where,
  type FirestoreError,
  type Query,
  type QuerySnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { DAY, MINUTE } from '../domain/constants';
import type { Milestone, Profile, PuppyEvent, Suggestions } from '../domain/types';
import { auth, db } from '../firebase';
import { eventFromDoc, milestoneFromDoc, profileFromDoc, suggestionsFromDoc } from './convert';
import { householdId, householdPath } from './session';

/** Live window for the main events listener; older days load on demand in History. */
export const LIVE_WINDOW_DAYS = 45;

/** The phone's anonymous Firebase session (no accounts, no passwords). */
export const user = signal<User | null>(null);
export const authReady = signal(false);
/** Set when the first anonymous sign-in failed, usually for lack of a connection. */
export const authError = signal<string | null>(null);

/** 'bad_link': the household id this phone has doesn't exist (or was rotated). */
export type LoadState = 'idle' | 'loading' | 'ready' | 'bad_link' | 'error';
export const loadState = signal<LoadState>('idle');
export const loadError = signal<string | null>(null);

export const profile = signal<Profile | null>(null);
export const milestones = signal<Milestone[]>([]);
export const suggestions = signal<Suggestions | null>(null);

/** Events keyed by id, merged from the recent window and the all-time per-type listeners. */
const eventMaps = signal<Record<string, Map<string, PuppyEvent>>>({});
export const allEvents = computed(() => {
  const merged = new Map<string, PuppyEvent>();
  for (const m of Object.values(eventMaps.value)) for (const [id, e] of m) merged.set(id, e);
  return [...merged.values()].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
});
/** Everything not soft-deleted, oldest first. */
export const events = computed(() => allEvents.value.filter((e) => !e.deleted));

export const online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
export const pendingWrites = signal(false);
export const lastSyncAt = signal<Date | null>(null);

/** Ticks every 30 s so countdowns and "ago" labels stay current. */
export const now = signal(new Date());
setInterval(() => (now.value = new Date()), 30_000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') now.value = new Date();
});
addEventListener('online', () => (online.value = true));
addEventListener('offline', () => (online.value = false));

export function displayName(uid: string | undefined | null): string {
  if (!uid) return 'Someone';
  return profile.value?.members[uid] ?? 'Someone';
}

let unsubs: Unsubscribe[] = [];

function stopListeners() {
  unsubs.forEach((u) => u());
  unsubs = [];
  eventMaps.value = {};
  profile.value = null;
  milestones.value = [];
  suggestions.value = null;
}

function onError(err: FirestoreError) {
  if (err.code === 'permission-denied') {
    loadState.value = 'bad_link';
  } else {
    loadState.value = 'error';
    loadError.value = err.message;
  }
}

function eventsListener(key: string, q: Query) {
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap: QuerySnapshot) => {
      const map = new Map<string, PuppyEvent>();
      snap.docs.forEach((d) => {
        const e = eventFromDoc(d);
        if (e) map.set(e.id, e);
      });
      // Refresh the clock too: a just-logged event is stamped "now" and must not look like
      // it's in the future relative to a clock that last ticked up to 30 s ago.
      now.value = new Date();
      eventMaps.value = { ...eventMaps.value, [key]: map };
      if (key === 'recent') {
        pendingWrites.value = snap.metadata.hasPendingWrites;
        if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
          lastSyncAt.value = new Date();
        }
        if (loadState.value === 'loading') loadState.value = 'ready';
      }
    },
    onError,
  );
}

function startListeners() {
  stopListeners();
  loadState.value = 'loading';
  const H = householdPath();
  const events = collection(db, `${H}/events`);
  const since = Timestamp.fromMillis(Date.now() - LIVE_WINDOW_DAYS * DAY);
  unsubs.push(
    eventsListener(
      'recent',
      query(events, where('occurredAt', '>=', since), orderBy('occurredAt')),
    ),
    // Single-field equality queries need no composite index.
    eventsListener('weight', query(events, where('type', '==', 'weight'))),
    eventsListener('training', query(events, where('type', '==', 'training'))),
    eventsListener('socialization', query(events, where('type', '==', 'socialization'))),
    onSnapshot(
      doc(db, `${H}/meta/profile`),
      (snap) => (profile.value = profileFromDoc(snap.data())),
      onError,
    ),
    onSnapshot(
      collection(db, `${H}/milestones`),
      (snap) => {
        milestones.value = snap.docs
          .map(milestoneFromDoc)
          .filter((m): m is Milestone => !!m)
          .sort((a, b) => a.order - b.order);
      },
      onError,
    ),
    onSnapshot(
      doc(db, `${H}/suggestions/current`),
      (snap) => (suggestions.value = suggestionsFromDoc(snap.data())),
      // Missing suggestions are normal on day one; never block the app on them.
      () => (suggestions.value = null),
    ),
  );
  // If the cache is empty and there's no signal, stop showing the skeleton after a while.
  setTimeout(() => {
    if (loadState.value === 'loading') loadState.value = 'ready';
  }, 8 * 1000);
}

function signIn() {
  authError.value = null;
  signInAnonymously(auth).catch((err: { code?: string; message?: string }) => {
    authError.value = err.code ?? err.message ?? 'unknown error';
    authReady.value = true;
  });
}

export function retrySignIn() {
  signIn();
}

export function initStore() {
  // Each phone gets an anonymous session once; it persists in IndexedDB like any sign-in.
  onAuthStateChanged(auth, (u) => {
    user.value = u;
    if (u) authReady.value = true;
    else signIn();
  });
  addEventListener('online', () => {
    if (!user.value) signIn();
  });
  // Listen to whichever household this phone has joined, once signed in.
  effect(() => {
    const signedIn = !!user.value;
    const hh = householdId.value;
    untracked(() => {
      if (signedIn && hh) startListeners();
      else {
        stopListeners();
        loadState.value = 'idle';
      }
    });
  });
}

/** Minutes since the last successful server sync, for Settings. */
export const syncAgeMin = computed(() =>
  lastSyncAt.value ? (now.value.getTime() - lastSyncAt.value.getTime()) / MINUTE : null,
);
