import { signal } from '@preact/signals';

/**
 * Which household this phone belongs to and who is holding it. Both live only on the phone:
 * the household id comes from the setup link (it's the shared secret), and the member is
 * picked once. An installed home-screen app keeps its own storage, so this survives restarts.
 */
const HOUSEHOLD_KEY = 'navy.household';
const MEMBER_KEY = 'navy.member';

/** Household ids are long random strings; anything shorter is a typo or a guess. */
const ID_PATTERN = /^[A-Za-z0-9_-]{24,64}$/;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Private mode or storage disabled: the app still works until it's closed.
  }
}

export const householdId = signal<string | null>(read(HOUSEHOLD_KEY));
export const memberId = signal<string | null>(read(MEMBER_KEY));

export function householdPath(): string {
  if (!householdId.value) throw new Error('This phone has not joined a household yet');
  return `households/${householdId.value}`;
}

/** Accepts a full setup link, just its "#join=…" part, or the bare id. */
export function parseSetupLink(text: string): string | null {
  const t = text.trim();
  const match = t.match(/#join=([A-Za-z0-9_-]+)/) ?? t.match(/^([A-Za-z0-9_-]+)$/);
  const id = match?.[1];
  return id && ID_PATTERN.test(id) ? id : null;
}

export function joinHousehold(id: string) {
  if (id !== householdId.value) {
    write(MEMBER_KEY, null);
    memberId.value = null;
  }
  write(HOUSEHOLD_KEY, id);
  householdId.value = id;
}

export function chooseMember(id: string | null) {
  write(MEMBER_KEY, id);
  memberId.value = id;
}

/** Forget the household on this phone (the data itself is untouched). */
export function leaveHousehold() {
  write(HOUSEHOLD_KEY, null);
  write(MEMBER_KEY, null);
  householdId.value = null;
  memberId.value = null;
}

export function setupLink(): string | null {
  if (!householdId.value) return null;
  return `${location.origin}${import.meta.env.BASE_URL}#join=${householdId.value}`;
}

/** Opening the setup link joins this phone, then the secret is wiped from the address bar. */
export function consumeJoinHash() {
  if (!location.hash.startsWith('#join=')) return;
  const id = parseSetupLink(location.hash);
  if (id) joinHousehold(id);
  history.replaceState(null, '', `${location.pathname}${location.search}#/today`);
}
