/**
 * Replace a leaked setup link: copies everything in the household to a new random id, prints
 * the new link, and (with --delete-old) deletes the old copy so the old link stops working.
 *
 *   GOOGLE_APPLICATION_CREDENTIALS=~/keys/navy-sa.json \
 *     npm run rotate:household -- --project <project-id> --from <old-id> [--delete-old]
 *
 * Run it without --delete-old first, open the new link on both phones, then run it again
 * with --from <old-id> --to <new-id> --delete-old to finish.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore, type DocumentReference } from 'firebase-admin/firestore';
import { randomBytes } from 'node:crypto';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    project: { type: 'string' },
    from: { type: 'string' },
    to: { type: 'string' },
    'delete-old': { type: 'boolean', default: false },
    'base-url': { type: 'string', default: 'https://trilldyl.github.io/navy-tracker/' },
  },
});

if (!values.project || !values.from) {
  console.error(
    'Usage: npm run rotate:household -- --project <id> --from <old-id> [--to <new-id>] [--delete-old]',
  );
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId: values.project });
const db = getFirestore();

/** Copy a document and every subcollection under it. Returns the number of documents copied. */
async function copyTree(from: DocumentReference, to: DocumentReference): Promise<number> {
  let count = 0;
  const snap = await from.get();
  if (snap.exists) {
    await to.set(snap.data() ?? {});
    count++;
  }
  for (const col of await from.listCollections()) {
    const docs = await col.listDocuments();
    for (const d of docs) count += await copyTree(d, to.collection(col.id).doc(d.id));
  }
  return count;
}

async function main() {
  const oldRef = db.doc(`households/${values.from}`);
  if (!(await oldRef.get()).exists) throw new Error(`households/${values.from} doesn't exist.`);

  let newId = values.to;
  if (!newId) {
    newId = randomBytes(24).toString('base64url');
    const copied = await copyTree(oldRef, db.doc(`households/${newId}`));
    console.log(`Copied ${copied} documents to the new household.`);
    console.log(`
New setup link. Open it on both phones (each will ask who it's for again):
  ${values['base-url']}#join=${newId}

Point the data repo at it:
  gh secret set NAVY_HOUSEHOLD_ID --repo TrillDyl/navy-tracker-data --body ${newId}
`);
  }

  if (values['delete-old']) {
    await db.recursiveDelete(oldRef);
    console.log(`Deleted households/${values.from}. The old link no longer works.`);
  } else {
    console.log(
      `The old link still works until you run:\n  npm run rotate:household -- --project ${values.project} --from ${values.from} --to ${newId} --delete-old`,
    );
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
