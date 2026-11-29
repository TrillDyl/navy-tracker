import {
  collection,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type DocumentData,
} from 'firebase/firestore';
import { dateKey } from '../domain/time';
import type { FeedingSlot, Milestone, Profile, PuppyEvent } from '../domain/types';
import { db } from '../firebase';
import { eventToFields } from './convert';
import { householdPath, memberId } from './session';
import { showToast } from './ui';

/** The member logging on this phone ("dylan", "emma"), picked once per phone. */
function me(): string {
  const m = memberId.value;
  if (!m) throw new Error('Pick who you are first');
  return m;
}

/**
 * Writes are fire-and-forget: the local cache applies them instantly (and offline), and the
 * promise only settles once the server has it. Failures surface as a toast.
 */
function commit(p: Promise<void>, what: string) {
  p.catch((err: unknown) => {
    console.error(err);
    showToast({ message: `Couldn't save ${what}. ${(err as Error).message ?? ''}`, tone: 'error' });
  });
}

export type NewEvent = Omit<
  PuppyEvent,
  'id' | 'createdAt' | 'updatedAt' | 'loggedBy' | 'deleted' | 'occurredAt'
> & { occurredAt?: Date };

/** Log an event; returns its client-generated id so undo/edit work before it syncs. */
export function logEvent(e: NewEvent): string {
  const ref = doc(collection(db, `${householdPath()}/events`));
  const fields: DocumentData = {
    ...eventToFields({ ...e, occurredAt: e.occurredAt ?? new Date() }),
    loggedBy: me(),
    deleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  commit(setDoc(ref, fields), 'that entry');
  return ref.id;
}

export function updateEvent(id: string, patch: Partial<PuppyEvent>) {
  const fields: DocumentData = {
    ...eventToFields(patch),
    editedBy: me(),
    updatedAt: serverTimestamp(),
  };
  // Optional fields passed as undefined are cleared.
  for (const [k, v] of Object.entries(patch)) if (v === undefined) fields[k] = deleteField();
  commit(updateDoc(doc(db, `${householdPath()}/events/${id}`), fields), 'that change');
}

export function softDelete(id: string) {
  updateEvent(id, { deleted: true });
}

export function restore(id: string) {
  updateEvent(id, { deleted: false });
}

export function saveProfile(p: Profile) {
  commit(
    setDoc(doc(db, `${householdPath()}/meta/profile`), {
      ...p,
      updatedAt: serverTimestamp(),
      updatedBy: me(),
    }),
    'settings',
  );
}

/** New feeding schedule effective today, recorded in the history (same-day edits replace). */
export function saveFeedingSchedule(p: Profile, schedule: FeedingSlot[]) {
  const today = dateKey(new Date());
  const history = p.feedingScheduleHistory.filter((v) => v.effectiveDate !== today);
  history.push({ effectiveDate: today, schedule });
  history.sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
  saveProfile({ ...p, feedingSchedule: schedule, feedingScheduleHistory: history });
}

export function updateMilestone(
  m: Milestone,
  patch: Partial<Pick<Milestone, 'status' | 'notes' | 'achievedAt'>>,
) {
  const status = patch.status ?? m.status;
  let achievedAt = 'achievedAt' in patch ? patch.achievedAt : m.achievedAt;
  if (patch.status === 'done' && !achievedAt) achievedAt = new Date();
  if (patch.status && patch.status !== 'done') achievedAt = null;
  commit(
    updateDoc(doc(db, `${householdPath()}/milestones/${m.id}`), {
      status,
      notes: patch.notes ?? m.notes,
      achievedAt: achievedAt ? Timestamp.fromDate(achievedAt) : null,
      updatedBy: me(),
      updatedAt: serverTimestamp(),
    }),
    'that milestone',
  );
}
