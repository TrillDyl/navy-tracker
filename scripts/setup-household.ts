/**
 * One-time setup for the real Firebase project. Creates a household with a new random secret
 * id, its profile and milestone list, and prints the setup link each phone opens once.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=~/keys/navy-sa.json \
 *     npm run setup:household -- --project <project-id> --member Dylan --member Emma
 *
 * Re-run with --household <id> to update an existing household (adds missing members, refreshes
 * milestone definitions). It never overwrites milestone progress or an existing profile.
 * The id is a secret: it's printed here and stored only on the phones and in the private data
 * repo's NAVY_HOUSEHOLD_ID secret. Keep the key file outside this repo.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';
import { DEFAULT_FEEDING_SCHEDULE } from '../src/domain/constants';
import { buildMilestoneSeed } from '../src/domain/milestones';

const { values } = parseArgs({
  options: {
    project: { type: 'string' },
    member: { type: 'string', multiple: true },
    household: { type: 'string' },
    birth: { type: 'string', default: '2026-09-30' },
    home: { type: 'string', default: '2026-11-29' },
    'base-url': { type: 'string', default: 'https://trilldyl.github.io/navy-tracker/' },
  },
});

if (!values.project || (!values.household && !values.member?.length)) {
  console.error(
    'Usage: npm run setup:household -- --project <id> --member Dylan --member Emma [--household <id>]',
  );
  process.exit(1);
}

/** "Dylan" → "dylan": the member id stored on entries (loggedBy) and picked on each phone. */
const slug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '') || 'member';
const members = Object.fromEntries((values.member ?? []).map((n) => [slug(n), n.trim()]));

/** 32 url-safe characters (192 bits): unguessable, and fine to paste into a link. */
const newHouseholdId = () => randomBytes(24).toString('base64url');

initializeApp({ credential: applicationDefault(), projectId: values.project });
const db = getFirestore();

async function main() {
  const id = values.household ?? newHouseholdId();
  const H = `households/${id}`;
  const household = db.doc(H);
  if (values.household && !(await household.get()).exists) {
    throw new Error(`${H} doesn't exist in project ${values.project}. Check the id.`);
  }
  if (!values.household) await household.set({ createdAt: FieldValue.serverTimestamp() });

  const profileRef = db.doc(`${H}/meta/profile`);
  const profile = await profileRef.get();
  if (profile.exists) {
    const existing = (profile.get('members') ?? {}) as Record<string, string>;
    await profileRef.update({ members: { ...members, ...existing } });
    console.log('Profile exists; added any missing members.');
  } else {
    await profileRef.set({
      dogName: 'Navy',
      birthDate: values.birth,
      homeDate: values.home,
      members,
      weightUnit: 'lb',
      feedingSchedule: DEFAULT_FEEDING_SCHEDULE,
      feedingScheduleHistory: [{ effectiveDate: values.home, schedule: DEFAULT_FEEDING_SCHEDULE }],
      currentPhase: 1,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: Object.keys(members)[0] ?? 'setup',
    });
    console.log(`Profile created for ${Object.values(members).join(' and ')}.`);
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

  const link = `${values['base-url']}#join=${id}`;
  console.log(`
Household id (secret): ${id}

Setup link. Open it once on each phone (or paste it into the app):
  ${link}

Give the private data repo the same id:
  gh secret set NAVY_HOUSEHOLD_ID --repo TrillDyl/navy-tracker-data --body ${id}
`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
