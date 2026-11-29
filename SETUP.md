# Setting up Navy Tracker

This guide gets the app from "code on GitHub" to "on both iPhones". Allow about 20 minutes.
Everything runs on free plans: GitHub Pages, and Firebase's **Spark (free) plan**. You never need
to add a billing account.

There are **no accounts or passwords**. Each phone opens a private **setup link** once, taps
"I'm Dylan" or "I'm Emma", and stays set up. The link works like a house key: anyone who has it
can see and change Navy's log, so only send it to each other. If it ever leaks, see
[Replace the setup link](#replace-the-setup-link).

Steps marked **CLI** can be done from the terminal instead of clicking. Claude can run those for
you once you've done step 0.

The live app will be at **https://trilldyl.github.io/navy-tracker/**.

---

## 0. Install the tools and sign in to Firebase (once, on your Mac)

```bash
npm install -g firebase-tools
firebase login
```

`firebase login` opens a browser. Pick the Google account that should own the Firebase project.
This is for you as the developer; the app itself has no sign-in.

## 1. Create the Firebase project and the web app

1. Go to <https://console.firebase.google.com> and click **Create a project** (or **Add project**).
2. Name it `navy-tracker`. Firebase may add a suffix such as `navy-tracker-1a2b3`; that full value
   is your **project ID**. Write it down.
3. Turn **Google Analytics off**, then click **Create project** and wait for it to finish.
4. On the project overview page, click the **Web** icon (`</>`).
5. App nickname: `Navy`. Leave "Firebase Hosting" **unchecked**. Click **Register app**.
6. Firebase shows a `firebaseConfig = { ... }` block. Copy the values into
   [`src/firebase-config.ts`](src/firebase-config.ts) (`apiKey`, `authDomain`, `projectId`,
   `storageBucket`, `messagingSenderId`, `appId`). These values are public by design. Access to
   the data is controlled by the Firestore rules and the secret household id, not by this config.
7. Put your project ID in [`.firebaserc`](.firebaserc) (replace `YOUR_PROJECT_ID`).

**CLI** for steps 1–6:

```bash
firebase projects:create navy-tracker-<something-unique> --display-name "Navy Tracker"
firebase apps:create web Navy --project <project-id>
firebase apps:sdkconfig web --project <project-id>
```

## 2. Turn on anonymous sign-in

The app signs each phone in silently and anonymously. Nobody ever sees it, but the Firestore
rules require it.

1. In the Firebase console's left menu, open **Build → Authentication** and click **Get started**.
2. On the **Sign-in method** tab, click **Anonymous**, switch it **on** and click **Save**.

Leave **Authentication → Settings → User actions → "Enable create (sign-up)"** turned **on**.
Each new phone needs to create its own anonymous session.

## 3. Create the Firestore database

1. Open **Build → Firestore Database** and click **Create database**.
2. If asked for an edition, choose **Standard**.
3. Location: **`nam5 (United States)`**. This can't be changed later.
4. Choose **Start in production mode** and click **Create**.
5. Deploy the security rules from this repo, which replace the default "deny all" rules:

```bash
firebase deploy --only firestore:rules,firestore:indexes --project <project-id>
```

**CLI** for steps 1–4: `firebase firestore:databases:create "(default)" --location nam5 --project <project-id>`

> **Shortcut for steps 4 and 5.** Download the key (step 4, items 1–2), then run
> `bash scripts/finish-setup.sh` from this folder. It moves the key to `~/keys/navy-sa.json`,
> sets both data-repo secrets, creates the household and prints the setup link.

## 4. Create a service account key

The key lets two trusted things act as an admin: the one-time setup script (run on your Mac) and
the private data repo's GitHub Actions. **Never commit it.**

1. In the console, click the **gear icon → Project settings → Service accounts**.
2. Click **Generate new private key**, then **Generate key**. A `.json` file downloads.
3. Move it somewhere outside every repo, for example `~/keys/navy-sa.json`.
4. Add it as a secret in the private data repo:

```bash
gh secret set FIREBASE_SERVICE_ACCOUNT --repo TrillDyl/navy-tracker-data < ~/keys/navy-sa.json
```

## 5. Create the household and get the setup link

Run this from this repo's folder:

```bash
GOOGLE_APPLICATION_CREDENTIALS=~/keys/navy-sa.json npm run setup:household -- --project <project-id> --member Dylan --member Emma
```

It creates the household under a new random secret id, plus the profile and the milestone list.
It then prints:

- the **setup link**: `https://trilldyl.github.io/navy-tracker/#join=<secret>`
- a `gh secret set NAVY_HOUSEHOLD_ID …` command. **Run it**, so the data repo knows which
  household to export.

Save the link somewhere private, such as a note only you two can see. Running the command again
without `--household` creates a second, empty household, so keep the id.

Then commit the filled-in `src/firebase-config.ts` and `.firebaserc` and push to `main`. The
**Test and deploy** workflow builds and publishes the site in about two minutes. Watch it with
`gh run watch`.

## 6. Install on each iPhone

1. Open **Safari** (not Chrome) and go to <https://trilldyl.github.io/navy-tracker/>, the plain
   address without the link.
2. Tap the **Share** button (the square with an up arrow).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Copy the setup link (for example, long-press it in Messages and tap **Copy**).
5. Open **Navy** from the home screen and tap **Paste from clipboard**. You can also long-press
   the box, paste, and tap **Join**.
6. Tap **I'm Dylan** or **I'm Emma**. Done for good on that phone.

Why paste instead of opening the link? The home-screen app keeps its own storage, separate from
Safari. Opening the link in Safari would set up Safari, not the installed app.

The first launch needs the internet for a few seconds. After that the app works offline:
anything you log with no signal is saved on the phone and syncs when you're back online.

### Check it works

- [ ] The app opens full screen from the home screen, with no Safari address bar.
- [ ] Log a pee on one phone; it appears on the other within a few seconds, with the right name.
- [ ] Turn on Airplane Mode, log something, and see "Offline, will sync". Turn Airplane Mode off and
      the badge clears.
- [ ] Force-quit the app and reopen it. It's still set up and today's entries are there.

---

## Replace the setup link

Do this if the link was ever shared with someone it shouldn't have been.

```bash
GOOGLE_APPLICATION_CREDENTIALS=~/keys/navy-sa.json npm run rotate:household -- --project <project-id> --from <old-id>
```

1. The script copies everything to a new secret id and prints the new link and a new
   `gh secret set NAVY_HOUSEHOLD_ID …` command. Run that command.
2. On each phone, open **Settings → Remove from this phone**, then paste the new link.
3. Delete the old copy so the old link stops working. The script prints the exact command
   (`… --from <old-id> --to <new-id> --delete-old`).

## Optional hardening

Restrict the browser API key to your site. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials),
pick your project, open the key named **Browser key (auto created by Firebase)**, choose
**Website restrictions**, and add `https://trilldyl.github.io/*` (plus `http://localhost:5173/*` if
you develop locally against the real project). Save.

---

## Troubleshooting

**"That doesn't look like a Navy setup link"**
Only part of the link got copied. Copy the whole thing; it ends in `#join=` followed by about 32
letters and numbers.

**"That link doesn't work"**
The id doesn't match a household. Either the link was mistyped, or it was replaced (see above).
Tap **Enter a new link** and paste the current one.

**"Connect once to finish setup"**
The first launch couldn't reach Firebase. Connect to Wi-Fi or cellular and tap **Try again**. If
it keeps failing online, check that Anonymous sign-in is turned on (step 2) and that "Enable
create (sign-up)" is on.

**Wrong name on entries**
Open **Settings → This phone → Switch** and pick the right person. Entries already logged keep
the name they were logged with; edit them if needed.

**"Almost there" screen**
`src/firebase-config.ts` is still empty in the deployed build. Fill it in (step 1), then commit
and push.

**Blank white screen after a deploy**
Almost always a base-path problem. The app must be served from `/navy-tracker/`:

- `vite.config.ts` must have `base: '/navy-tracker/'`, matching the repo name exactly.
- In the repo's **Settings → Pages**, "Source" must be **GitHub Actions**.
- Open the site in desktop Chrome, then check the DevTools Console for 404s on `/assets/...`
  (wrong base) or a failed workflow under the repo's **Actions** tab.
- If an old version is stuck on a phone, close the app fully and reopen it twice. The service
  worker updates itself on the next launch.

**"Offline, will sync" never goes away**

- Check the phone actually has a connection (open any website).
- If it shows "Syncing…" while online, a write may have been rejected by the rules. Open the app on
  a computer with the same link and check the console for `permission-denied`.
- Force-quit the app and reopen it. Pending entries are kept on the phone and retried.
