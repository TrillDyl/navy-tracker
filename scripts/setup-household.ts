/**
 * One-time setup for the real Firebase project. Creates the household document (the two
 * member UIDs), the profile and the milestone list. Safe to re-run: it never overwrites
 * milestone progress or an existing profile, and only adds missing members' names.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=~/keys/navy-sa.json \
 *     npm run setup:household -- --project <project-id> \
 *       --member <uid>=Dylan --member <uid>=Emma
 *
 * Keep the key file outside this repo.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { parseArgs } from 'node:util';
import { DEFAULT_FEEDING_SCHEDULE } from '../src/domain/constants';
import { buildMilestoneSeed } from '../src/domain/milestones';

const { values } = parseArgs({
  options: {
    project: { type: 'string' },
    member: { type: 'string', multiple: true },
    birth: { type: 'string', default: '2026-09-30' },
    home: { type: 'string', default: '2026-11-29' },
  },
});

const members = (values.member ?? []).map((m) => {
  const [uid, name] = m.split('=');
  if (!uid || !name) throw new Error(`--member must look like <uid>=<Name>, got "${m}"`);
  return { uid: uid.trim(), name: name.trim() };
});

if (!values.project || members.length === 0) {
  console.error('Usage: npm run setup:household -- --project <id> --member <uid>=<Name> [...]');
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) {
  console.warn(`Note: FIRESTORE_EMULATOR_HOST is set, so this writes to the emulator.`);
}

initializeApp({ credential: applicationDefault(), projectId: values.project });
const db = getFirestore();
const H = 'households/navy';

async function main() {
  await db.doc(H).set({ memberUids: members.map((m) => m.uid) });
  console.log(`households/navy: ${members.length} member(s)`);

  const profileRef = db.doc(`${H}/meta/profile`);
  const profile = await profileRef.get();
  const names = Object.fromEntries(members.map((m) => [m.uid, m.name]));
  if (profile.exists) {
    const existing = (profile.get('members') ?? {}) as Record<string, string>;
    await profileRef.update({ members: { ...names, ...existing } });
    console.log('Profile exists; added any missing member names.');
  } else {
    await profileRef.set({
      dogName: 'Navy',
      birthDate: values.birth,
      homeDate: values.home,
      members: names,
      weightUnit: 'lb',
      feedingSchedule: DEFAULT_FEEDING_SCHEDULE,
      feedingScheduleHistory: [{ effectiveDate: values.home, schedule: DEFAULT_FEEDING_SCHEDULE }],
      currentPhase: 1,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: members[0]?.uid ?? '',
    });
    console.log('Profile created.');
  }

  let created = 0;
  for (const m of buildMilestoneSeed(values.birth as string, values.home as string)) {
    const ref = db.doc(`${H}/milestones/${m.id}`);
    const { id: _id, achievedAt, ...rest } = m;
    const snap = await ref.get();
    if (snap.exists) {
      // Refresh the definition (title, targets) but keep progress.
      const { status: _s, notes: _n, updatedBy: _u, ...definition } = rest;
      await ref.update(definition);
    } else {
      await ref.set({ ...rest, achievedAt: achievedAt ? Timestamp.fromDate(achievedAt) : null });
      created++;
    }
  }
  console.log(`Milestones: ${created} created, the rest refreshed.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
