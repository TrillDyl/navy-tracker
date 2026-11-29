/**
 * Loads ~3 days of realistic sample data into the local Emulator Suite. Emulator only:
 * refuses to run unless the emulator hosts are set (npm run seed sets them).
 *
 * Dev sign-ins (emulator only): dylan@navy.test / emma@navy.test, password navy-dev-1234.
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp, FieldValue } from 'firebase-admin/firestore';
import { DEFAULT_FEEDING_SCHEDULE } from '../src/domain/constants';
import { buildMilestoneSeed } from '../src/domain/milestones';
import { addDays, dateKey, startOfDay } from '../src/domain/time';

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error(
    'Refusing to seed: FIRESTORE_EMULATOR_HOST and FIREBASE_AUTH_EMULATOR_HOST must be set.',
  );
  process.exit(1);
}

const PROJECT = 'demo-navy';
const PASSWORD = 'navy-dev-1234';
initializeApp({ projectId: PROJECT });
const auth = getAuth();
const db = getFirestore();
const H = 'households/navy';

async function user(email: string, name: string): Promise<string> {
  try {
    return (await auth.getUserByEmail(email)).uid;
  } catch {
    return (await auth.createUser({ email, password: PASSWORD, displayName: name })).uid;
  }
}

async function clear(path: string) {
  const snap = await db.collection(path).get();
  const batch = db.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
}

type Ev = Record<string, unknown> & { type: string; at: string; by?: 'd' | 'e' };

/** One day's routine; "+1 02:00" means the small hours of the next day. */
function day(n: number): Ev[] {
  const base: Ev[] = [
    { type: 'sleep_end', at: '06:05', by: 'd' },
    { type: 'pee', at: '06:08', by: 'd' },
    { type: 'poop', at: '06:15', by: 'd' },
    { type: 'ate', at: '07:05', meal: 'breakfast', slot: '07:00', by: 'e' },
    { type: 'pee', at: '07:22', by: 'e' },
    { type: 'poop', at: '07:40', by: 'e' },
    {
      type: 'training',
      at: '08:00',
      by: 'd',
      durationMin: 5,
      location: 'home',
      commands: [
        { commandId: 'name', attempts: 8, successes: 6 + (n % 2) },
        { commandId: 'marker', attempts: 6, successes: 5 },
        { commandId: 'sit', attempts: 10, successes: 6 + n },
      ],
    },
    { type: 'nap_start', at: '08:30', by: 'd' },
    { type: 'nap_end', at: '10:05', by: 'e' },
    { type: 'pee', at: '10:08', by: 'e' },
    { type: 'socialization', at: '10:30', by: 'e', category: 'people', note: 'Neighbor said hi' },
    { type: 'drank_a_lot', at: '10:45', by: 'e' },
    { type: 'pee', at: '11:00', by: 'e' },
    { type: 'ate', at: '12:15', meal: 'lunch', slot: '12:00', by: 'd' },
    { type: 'poop', at: '12:35', by: 'd' },
    { type: 'pee', at: '12:38', by: 'd' },
    { type: 'socialization', at: '12:50', by: 'd', category: n === 1 ? 'sounds' : 'surfaces' },
    { type: 'nap_start', at: '13:00', by: 'd' },
    { type: 'nap_end', at: '14:40', by: 'd' },
    { type: 'pee', at: '14:44', by: 'd' },
    {
      type: 'training',
      at: '16:00',
      by: 'e',
      durationMin: 4,
      location: n === 2 ? 'yard' : 'home',
      commands: [{ commandId: 'recall', attempts: 6, successes: 5, firstCallSuccesses: 4 }],
    },
    { type: 'pee', at: '16:15', by: 'e' },
    { type: 'nap_start', at: '16:30', by: 'e' },
    { type: 'nap_end', at: '17:35', by: 'e' },
    { type: 'pee', at: '17:38', by: 'e' },
    { type: 'ate', at: '18:20', meal: 'dinner', slot: '18:00', by: 'e' },
    { type: 'poop', at: '18:42', by: 'd' },
    { type: 'pee', at: '19:30', by: 'd' },
    { type: 'socialization', at: '19:45', by: 'd', category: 'handling', note: 'Paws and ears' },
    { type: 'pee', at: '21:15', by: 'd' },
    { type: 'sleep_start', at: '21:30', by: 'd' },
    { type: 'pee', at: '+1 02:10', by: 'e', note: 'Overnight trip' },
  ];
  if (n === 1) {
    base.push({
      type: 'accident',
      at: '15:30',
      by: 'e',
      kind: 'pee',
      location: 'living room rug',
      note: 'Right after play',
    });
  }
  if (n === 0)
    base.push({ type: 'accident', at: '11:40', by: 'd', kind: 'pee', location: 'kitchen' });
  return base;
}

async function main() {
  const dylan = await user('dylan@navy.test', 'Dylan');
  const emma = await user('emma@navy.test', 'Emma');
  const by = (b?: 'd' | 'e') => (b === 'e' ? emma : dylan);

  await Promise.all(
    ['events', 'milestones', 'suggestions', 'suggestionHistory'].map((c) => clear(`${H}/${c}`)),
  );

  const birthDate = '2026-09-30';
  const homeDate = '2026-11-29';
  await db.doc(H).set({ memberUids: [dylan, emma] });
  await db.doc(`${H}/meta/profile`).set({
    dogName: 'Navy',
    birthDate,
    homeDate,
    members: { [dylan]: 'Dylan', [emma]: 'Emma' },
    weightUnit: 'lb',
    feedingSchedule: DEFAULT_FEEDING_SCHEDULE,
    feedingScheduleHistory: [{ effectiveDate: homeDate, schedule: DEFAULT_FEEDING_SCHEDULE }],
    currentPhase: 1,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: dylan,
  });

  const batch = db.batch();
  for (const m of buildMilestoneSeed(birthDate, homeDate)) {
    const { id, achievedAt, ...rest } = m;
    const status = id === 'name_marker' ? 'in_progress' : rest.status;
    batch.set(db.doc(`${H}/milestones/${id}`), {
      ...rest,
      status,
      achievedAt: achievedAt ? Timestamp.fromDate(achievedAt) : null,
    });
  }

  const now = new Date();
  const today = startOfDay(now);
  let count = 0;
  for (const offset of [2, 1, 0]) {
    const d = addDays(today, -offset);
    for (const e of day(offset)) {
      const { at, by: who, slot, ...fields } = e;
      const [dayShift, hm] = at.startsWith('+1 ') ? [1, at.slice(3)] : [0, at];
      const [h, m] = hm.split(':').map(Number);
      const when = addDays(d, dayShift);
      when.setHours(h ?? 0, m ?? 0, 0, 0);
      if (when > now) continue;
      const doc: Record<string, unknown> = {
        ...fields,
        occurredAt: Timestamp.fromDate(when),
        createdAt: Timestamp.fromDate(when),
        updatedAt: Timestamp.fromDate(when),
        loggedBy: by(who),
        deleted: false,
      };
      if (slot) {
        const s = new Date(d);
        const [sh, sm] = String(slot).split(':').map(Number);
        s.setHours(sh ?? 0, sm ?? 0, 0, 0);
        doc.scheduledFor = Timestamp.fromDate(s);
      }
      batch.set(db.collection(`${H}/events`).doc(), doc);
      count++;
    }
  }

  // A few weekly weights, the first at the vet.
  const weights: [number, number, string][] = [
    [14, 12.6, 'vet'],
    [7, 14.4, 'home_scale'],
    [1, 16.1, 'home_scale'],
  ];
  for (const [ago, value, method] of weights) {
    const when = addDays(today, -ago);
    when.setHours(9, 0, 0, 0);
    batch.set(db.collection(`${H}/events`).doc(), {
      type: 'weight',
      value,
      unit: 'lb',
      method,
      occurredAt: Timestamp.fromDate(when),
      createdAt: Timestamp.fromDate(when),
      updatedAt: Timestamp.fromDate(when),
      loggedBy: dylan,
      deleted: false,
    });
    count++;
  }

  const generatedAt = new Date(now.getTime() - 3 * 3_600_000).toISOString();
  batch.set(db.doc(`${H}/suggestions/current`), {
    generatedAt,
    generatedBy: 'claude',
    basedOnDataThrough: generatedAt,
    summary:
      'Two good days. Pees come about 5 minutes after waking and poops about 20 minutes after meals. The one accident followed a play session with no break.',
    pottySchedule: [
      { time: '06:05', reason: 'On waking' },
      { time: '07:25', reason: 'After breakfast' },
      { time: '10:10', reason: 'After the morning nap' },
      { time: '12:35', reason: 'After lunch' },
      { time: '15:15', reason: 'Before afternoon play' },
      { time: '18:40', reason: 'After dinner' },
      { time: '21:15', reason: 'Last call' },
    ],
    rules: { afterWakeMin: 5, afterMealMin: 20, afterDrinkMin: 15, maxAwakeGapMin: 60 },
    napWindows: [
      { start: '08:30', end: '10:00' },
      { start: '13:00', end: '14:45' },
      { start: '16:30', end: '17:30' },
    ],
    feedingNotes: 'Dinner ran 20 minutes late both days, which pushed the evening poop later.',
    weightNote: 'Gaining steadily, about 1.7 lb a week.',
    trainingFocus: [
      { commandId: 'name', why: 'Close to reliable at home; try it in the yard.' },
      { commandId: 'recall', why: 'First-call rate is 67%. Keep sessions short and fun.' },
    ],
    milestoneNotes: [{ milestoneId: 'name_marker', note: 'On track for 9 weeks.' }],
    watchouts: ['Take him out right after play, before he finds the rug.'],
  });
  await batch.commit();
  console.log(`Seeded ${count} events, profile, milestones and suggestions for ${dateKey(now)}.`);
  console.log(`Sign in with dylan@navy.test or emma@navy.test / ${PASSWORD}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
