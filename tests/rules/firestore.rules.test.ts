import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

/** The secret household id from the setup link. */
const HH = 'hh_Q8f3kL2mN9pR4sT7vW1xY6zA';
const H = `households/${HH}`;
/** A well-formed id nobody created. */
const UNKNOWN = 'hh_000000000000000000000000';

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
    await setDoc(doc(db, H), { createdAt: Timestamp.now() });
    await setDoc(doc(db, `${H}/meta/profile`), profile('dylan'));
    await setDoc(doc(db, `${H}/milestones/name_marker`), {
      kind: 'milestone',
      title: 'Responds to name and marker word',
      phase: 1,
      order: 1,
      status: 'not_started',
      achievedAt: null,
      notes: '',
      updatedBy: null,
    });
    await setDoc(doc(db, `${H}/suggestions/current`), { summary: 'hi' });
    await setDoc(doc(db, `${H}/events/existing`), {
      type: 'pee',
      occurredAt: Timestamp.now(),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      loggedBy: 'emma',
      deleted: false,
    });
  });
});

function profile(by: string) {
  return {
    dogName: 'Navy',
    birthDate: '2026-09-30',
    homeDate: '2026-11-29',
    members: { dylan: 'Dylan', emma: 'Emma' },
    weightUnit: 'lb',
    feedingSchedule: [{ label: 'Breakfast', time: '07:00' }],
    feedingScheduleHistory: [],
    currentPhase: 1,
    updatedAt: serverTimestamp(),
    updatedBy: by,
  };
}

function newEvent(extra: Record<string, unknown> = {}) {
  return {
    type: 'pee',
    occurredAt: Timestamp.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    loggedBy: 'dylan',
    deleted: false,
    ...extra,
  };
}

/** Any anonymous sign-in: each phone gets its own. */
const phone = (id = 'anon-phone-1') =>
  env.authenticatedContext(id, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const unauthenticated = () => env.unauthenticatedContext().firestore();

describe('a phone with the setup link', () => {
  it('can read everything in the household', async () => {
    const db = phone();
    await assertSucceeds(getDoc(doc(db, H)));
    await assertSucceeds(getDocs(collection(db, `${H}/events`)));
    await assertSucceeds(getDoc(doc(db, `${H}/meta/profile`)));
    await assertSucceeds(getDocs(collection(db, `${H}/milestones`)));
    await assertSucceeds(getDoc(doc(db, `${H}/suggestions/current`)));
  });

  it('can log events of every shape', async () => {
    const db = phone();
    await assertSucceeds(setDoc(doc(db, `${H}/events/e1`), newEvent()));
    await assertSucceeds(
      setDoc(
        doc(db, `${H}/events/e2`),
        newEvent({ type: 'accident', kind: 'poop', location: 'rug', note: 'oops' }),
      ),
    );
    await assertSucceeds(
      setDoc(
        doc(db, `${H}/events/e3`),
        newEvent({
          type: 'training',
          durationMin: 5,
          location: 'home',
          commands: [{ commandId: 'sit', attempts: 5, successes: 4 }],
        }),
      ),
    );
    await assertSucceeds(
      setDoc(
        doc(db, `${H}/events/e4`),
        newEvent({ type: 'weight', value: 14.2, unit: 'lb', method: 'vet' }),
      ),
    );
  });

  it("can edit and soft-delete the other person's events", async () => {
    await assertSucceeds(
      updateDoc(doc(phone(), `${H}/events/existing`), {
        deleted: true,
        editedBy: 'dylan',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('can update the profile and milestone status', async () => {
    const db = phone();
    await assertSucceeds(setDoc(doc(db, `${H}/meta/profile`), profile('emma')));
    await assertSucceeds(
      updateDoc(doc(db, `${H}/milestones/name_marker`), {
        status: 'done',
        achievedAt: Timestamp.now(),
        notes: 'Nailed it',
        updatedBy: 'emma',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('works from a second phone with a different anonymous sign-in', async () => {
    await assertSucceeds(setDoc(doc(phone('anon-phone-2'), `${H}/events/e5`), newEvent()));
  });
});

describe('validation', () => {
  const put = (id: string, data: Record<string, unknown>) =>
    setDoc(doc(phone(), `${H}/events/${id}`), data);

  it('rejects unknown types and fields', async () => {
    await assertFails(put('x1', newEvent({ type: 'zoomies' })));
    await assertFails(put('x2', newEvent({ color: 'yellow' })));
  });

  it('rejects wrong field types', async () => {
    await assertFails(put('x3', newEvent({ occurredAt: 'yesterday' })));
    await assertFails(put('x4', newEvent({ type: 'accident', kind: 'both' })));
    await assertFails(put('x5', newEvent({ type: 'ate', meal: 'brunch' })));
    await assertFails(put('x6', newEvent({ type: 'weight', value: '14', unit: 'lb' })));
    await assertFails(put('x7', newEvent({ type: 'weight', value: 14, unit: 'stone' })));
    await assertFails(put('x8', newEvent({ type: 'socialization', category: 'cats' })));
    await assertFails(
      put('x9', newEvent({ type: 'training', durationMin: 5, location: 'moon', commands: [] })),
    );
    await assertFails(put('x10', newEvent({ loggedBy: '' })));
  });

  it('rejects hard deletes and rewriting who logged an entry', async () => {
    const db = phone();
    await assertFails(deleteDoc(doc(db, `${H}/events/existing`)));
    await assertFails(
      updateDoc(doc(db, `${H}/events/existing`), {
        loggedBy: 'dylan',
        editedBy: 'dylan',
        updatedAt: serverTimestamp(),
      }),
    );
  });

  it('does not let a phone change the household, suggestions or milestone definitions', async () => {
    const db = phone();
    await assertFails(setDoc(doc(db, H), { hacked: true }));
    await assertFails(setDoc(doc(db, `${H}/suggestions/current`), { summary: 'x' }));
    await assertFails(
      updateDoc(doc(db, `${H}/milestones/name_marker`), { title: 'Renamed', updatedBy: 'dylan' }),
    );
  });
});

describe('without the setup link', () => {
  it('blocks a signed-out client entirely', async () => {
    const db = unauthenticated();
    await assertFails(getDoc(doc(db, H)));
    await assertFails(getDocs(collection(db, `${H}/events`)));
    await assertFails(setDoc(doc(db, `${H}/events/s1`), newEvent()));
  });

  it('cannot discover households by listing them', async () => {
    await assertFails(getDocs(collection(phone(), 'households')));
  });

  it('cannot read or write a household id that does not exist', async () => {
    const db = phone();
    await assertFails(getDoc(doc(db, `households/${UNKNOWN}`)));
    await assertFails(getDocs(collection(db, `households/${UNKNOWN}/events`)));
    await assertFails(setDoc(doc(db, `households/${UNKNOWN}/events/s1`), newEvent()));
  });

  it('cannot create a household of its own', async () => {
    await assertFails(
      setDoc(doc(phone(), `households/${UNKNOWN}`), { createdAt: Timestamp.now() }),
    );
  });

  it('rejects short ids even if such a household existed', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'households/navy'), { createdAt: Timestamp.now() });
    });
    await assertFails(getDoc(doc(phone(), 'households/navy')));
  });

  it('denies paths outside households', async () => {
    await assertFails(setDoc(doc(phone(), 'other/doc'), { a: 1 }));
  });
});
