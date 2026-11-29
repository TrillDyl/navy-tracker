import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  getDocs,
  collection,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const MEMBER = 'member-a';
const OTHER_MEMBER = 'member-b';
const STRANGER = 'stranger';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-navy-rules',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'households/navy'), { memberUids: [MEMBER, OTHER_MEMBER] });
    await setDoc(doc(db, 'households/navy/meta/profile'), profile(MEMBER));
    await setDoc(doc(db, 'households/navy/milestones/name_marker'), {
      kind: 'milestone',
      title: 'Responds to name and marker word',
      phase: 1,
      order: 1,
      status: 'not_started',
      achievedAt: null,
      notes: '',
      updatedBy: null,
    });
    await setDoc(doc(db, 'households/navy/suggestions/current'), { summary: 'hi' });
    await setDoc(doc(db, 'households/navy/events/existing'), {
      type: 'pee',
      occurredAt: Timestamp.now(),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      loggedBy: OTHER_MEMBER,
      deleted: false,
    });
  });
});

function profile(uid: string) {
  return {
    dogName: 'Navy',
    birthDate: '2026-09-30',
    homeDate: '2026-11-29',
    members: { [MEMBER]: 'A', [OTHER_MEMBER]: 'B' },
    weightUnit: 'lb',
    feedingSchedule: [{ label: 'Breakfast', time: '07:00' }],
    feedingScheduleHistory: [],
    currentPhase: 1,
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
}

function newEvent(uid: string, extra: Record<string, unknown> = {}) {
  return {
    type: 'pee',
    occurredAt: Timestamp.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    loggedBy: uid,
    deleted: false,
    ...extra,
  };
}

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe('members', () => {
  it('can read everything under households/navy', async () => {
    const db = as(MEMBER);
    await assertSucceeds(getDoc(doc(db, 'households/navy')));
    await assertSucceeds(getDocs(collection(db, 'households/navy/events')));
    await assertSucceeds(getDoc(doc(db, 'households/navy/meta/profile')));
    await assertSucceeds(getDocs(collection(db, 'households/navy/milestones')));
    await assertSucceeds(getDoc(doc(db, 'households/navy/suggestions/current')));
  });

  it('can log events as themselves', async () => {
    const db = as(MEMBER);
    await assertSucceeds(setDoc(doc(db, 'households/navy/events/e1'), newEvent(MEMBER)));
    await assertSucceeds(
      setDoc(
        doc(db, 'households/navy/events/e2'),
        newEvent(MEMBER, { type: 'accident', kind: 'poop', location: 'rug', note: 'oops' }),
      ),
    );
    await assertSucceeds(
      setDoc(
        doc(db, 'households/navy/events/e3'),
        newEvent(MEMBER, {
          type: 'training',
          durationMin: 5,
          location: 'home',
          commands: [{ commandId: 'sit', attempts: 5, successes: 4 }],
        }),
      ),
    );
    await assertSucceeds(
      setDoc(
        doc(db, 'households/navy/events/e4'),
        newEvent(MEMBER, { type: 'weight', value: 14.2, unit: 'lb', method: 'vet' }),
      ),
    );
  });

  it("can edit and soft-delete the other member's events", async () => {
    const db = as(MEMBER);
    await assertSucceeds(
      updateDoc(doc(db, 'households/navy/events/existing'), {
        deleted: true,
        editedBy: MEMBER,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('can update the profile and milestone status', async () => {
    const db = as(MEMBER);
    await assertSucceeds(setDoc(doc(db, 'households/navy/meta/profile'), profile(MEMBER)));
    await assertSucceeds(
      updateDoc(doc(db, 'households/navy/milestones/name_marker'), {
        status: 'done',
        achievedAt: Timestamp.now(),
        notes: 'Nailed it',
        updatedBy: MEMBER,
        updatedAt: serverTimestamp(),
      }),
    );
  });
});

describe('validation', () => {
  const db = () => as(MEMBER);
  const put = (id: string, data: Record<string, unknown>) =>
    setDoc(doc(db(), `households/navy/events/${id}`), data);

  it('rejects unknown types and fields', async () => {
    await assertFails(put('x1', newEvent(MEMBER, { type: 'zoomies' })));
    await assertFails(put('x2', newEvent(MEMBER, { color: 'yellow' })));
  });

  it('rejects wrong field types', async () => {
    await assertFails(put('x3', newEvent(MEMBER, { occurredAt: 'yesterday' })));
    await assertFails(put('x4', newEvent(MEMBER, { type: 'accident', kind: 'both' })));
    await assertFails(put('x5', newEvent(MEMBER, { type: 'ate', meal: 'brunch' })));
    await assertFails(put('x6', newEvent(MEMBER, { type: 'weight', value: '14', unit: 'lb' })));
    await assertFails(put('x7', newEvent(MEMBER, { type: 'weight', value: 14, unit: 'stone' })));
    await assertFails(put('x8', newEvent(MEMBER, { type: 'socialization', category: 'cats' })));
    await assertFails(
      put(
        'x9',
        newEvent(MEMBER, { type: 'training', durationMin: 5, location: 'moon', commands: [] }),
      ),
    );
  });

  it('rejects logging as someone else or a hard delete', async () => {
    await assertFails(put('x10', newEvent(OTHER_MEMBER)));
    await assertFails(deleteDoc(doc(db(), 'households/navy/events/existing')));
  });

  it('keeps loggedBy fixed on edit', async () => {
    await assertFails(
      updateDoc(doc(db(), 'households/navy/events/existing'), {
        loggedBy: MEMBER,
        editedBy: MEMBER,
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('does not let a member change the household, suggestions or milestone definitions', async () => {
    await assertFails(setDoc(doc(db(), 'households/navy'), { memberUids: [MEMBER, STRANGER] }));
    await assertFails(setDoc(doc(db(), 'households/navy/suggestions/current'), { summary: 'x' }));
    await assertFails(
      updateDoc(doc(db(), 'households/navy/milestones/name_marker'), {
        title: 'Renamed',
        updatedBy: MEMBER,
      }),
    );
  });
});

describe('non-members', () => {
  for (const [label, getDb] of [
    ['a signed-in stranger', () => as(STRANGER)],
    ['an anonymous user', anon],
  ] as const) {
    it(`blocks ${label} from reading`, async () => {
      const db = getDb();
      await assertFails(getDoc(doc(db, 'households/navy')));
      await assertFails(getDocs(collection(db, 'households/navy/events')));
      await assertFails(getDoc(doc(db, 'households/navy/meta/profile')));
      await assertFails(getDoc(doc(db, 'households/navy/suggestions/current')));
    });

    it(`blocks ${label} from writing`, async () => {
      const db = getDb();
      await assertFails(setDoc(doc(db, 'households/navy/events/s1'), newEvent(STRANGER)));
      await assertFails(setDoc(doc(db, 'households/navy/meta/profile'), profile(STRANGER)));
    });
  }

  it('denies paths outside households/navy', async () => {
    await assertFails(setDoc(doc(as(MEMBER), 'other/doc'), { a: 1 }));
    await assertFails(getDoc(doc(as(MEMBER), 'households/other')));
  });
});
