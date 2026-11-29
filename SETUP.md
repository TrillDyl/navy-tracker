# Setting up Navy Tracker

This guide gets the app from "code on GitHub" to "on both iPhones". Allow about 30 minutes.
Everything runs on free plans: GitHub Pages, and Firebase's **Spark (free) plan**. You never need
to add a billing account.

Steps marked **CLI** can be done from the terminal instead of clicking. Claude can run those for
you once you've done step 0.

The live app will be at **https://trilldyl.github.io/navy-tracker/**.

---

## 0. Install the tools and sign in (once, on your Mac)

```bash
npm install -g firebase-tools
firebase login
```

`firebase login` opens a browser. Pick the Google account that should own the Firebase project.

## 1. Create the Firebase project and the web app

1. Go to <https://console.firebase.google.com> and click **Create a project** (or **Add project**).
2. Name it `navy-tracker`. Firebase may add a suffix such as `navy-tracker-1a2b3`; that full value
   is your **project ID**. Write it down.
3. Turn **Google Analytics off**, then click **Create project** and wait for it to finish.
4. On the project overview page, click the **Web** icon (`</>`).
5. App nickname: `Navy`. Leave "Firebase Hosting" **unchecked**. Click **Register app**.
6. Firebase shows a `firebaseConfig = { ... }` block. Copy the values into
   [`src/firebase-config.ts`](src/firebase-config.ts) (`apiKey`, `authDomain`, `projectId`,
   `storageBucket`, `messagingSenderId`, `appId`). These values are public by design. Your data is
   protected by sign-in plus the Firestore rules, not by hiding this config.
7. Put your project ID in [`.firebaserc`](.firebaserc) (replace `YOUR_PROJECT_ID`).

**CLI** for steps 1–6:

```bash
firebase projects:create navy-tracker-<something-unique> --display-name "Navy Tracker"
firebase apps:create web Navy --project <project-id>
firebase apps:sdkconfig web --project <project-id>
```

## 2. Turn on email/password sign-in and create your two accounts

1. In the Firebase console's left menu, open **Build → Authentication** and click **Get started**.
2. On the **Sign-in method** tab, click **Email/Password**, switch the first toggle **on** (leave
   "Email link" off), and click **Save**.
3. On the **Users** tab, click **Add user**. Enter Dylan's email and a password, then click
   **Add user**. Repeat for Emma.
4. Each user now has a **User UID** column (a long random string). Copy both UIDs; step 5 needs
   them.
5. On the **Settings** tab, open **User actions**, **uncheck "Enable create (sign-up)"**, and
   click **Save**. This stops strangers from creating accounts with your API key. The app has no
   sign-up screen either, but this setting is what actually enforces it.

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

## 4. Allow sign-in from GitHub Pages

1. Open **Authentication → Settings → Authorized domains**.
2. Click **Add domain**, enter `trilldyl.github.io`, and click **Add**.

## 5. Create a service account key and set up the household

The key lets two trusted things act as an admin: the one-time setup script (run on your Mac) and
the private data repo's GitHub Actions. **Never commit it.**

1. In the console, click the **gear icon → Project settings → Service accounts**.
2. Click **Generate new private key**, then **Generate key**. A `.json` file downloads.
3. Move it somewhere outside every repo, for example `~/keys/navy-sa.json`.
4. Add it as a secret in the private data repo:

```bash
gh secret set FIREBASE_SERVICE_ACCOUNT --repo TrillDyl/navy-tracker-data < ~/keys/navy-sa.json
```

5. Create the household (the two member UIDs), the profile and the milestone list. Run this from
   this repo's folder, with the two UIDs from step 2:

```bash
GOOGLE_APPLICATION_CREDENTIALS=~/keys/navy-sa.json npm run setup:household -- --project <project-id> --member <dylan-uid>=Dylan --member <emma-uid>=Emma
```

It's safe to run again. It never overwrites milestone progress or an existing profile.

6. Commit the filled-in `src/firebase-config.ts` and `.firebaserc` and push to `main`. The
   **Test and deploy** workflow builds and publishes the site in about two minutes. Watch it with
   `gh run watch`.

## 6. Install on each iPhone

1. Open **Safari** (not Chrome) and go to <https://trilldyl.github.io/navy-tracker/>.
2. Tap the **Share** button (the square with an up arrow).
3. Scroll down and tap **Add to Home Screen**, then **Add**.
4. Open **Navy** from the home screen and sign in **there**. The installed app keeps its own
   storage, separate from Safari, so signing in inside Safari doesn't carry over.
5. You stay signed in from then on. The app works offline: anything you log with no signal is
   saved on the phone and syncs when you're back online.

### Check it works

- [ ] The app opens full screen from the home screen, with no Safari address bar.
- [ ] Log a pee on one phone; it appears on the other within a few seconds.
- [ ] Turn on Airplane Mode, log something, and see "Offline, will sync". Turn Airplane Mode off and
      the badge clears.
- [ ] Force-quit the app and reopen it. You're still signed in and today's entries are there.

---

## Optional hardening

Restrict the browser API key to your site. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials),
pick your project, open the key named **Browser key (auto created by Firebase)**, choose
**Website restrictions**, and add `https://trilldyl.github.io/*` (plus `http://localhost:5173/*` if
you develop locally against the real project). Save.

---

## Troubleshooting

**Sign-in fails inside the installed app**

- "That email and password don't match": check the account under Authentication → Users. You can
  reset its password there.
- "No connection": sign-in needs the internet once; after that it works offline.
- Any other error with `auth/unauthorized-domain`: redo step 4 (`trilldyl.github.io` must be an
  authorized domain).
- Still stuck: delete the home-screen icon, clear Safari's website data for `trilldyl.github.io`
  (Settings → Apps → Safari → Advanced → Website Data), then add it to the home screen again.

**"Not set up yet" after signing in**
Your UID isn't in the household. Re-run the setup command in step 5 with both `--member` values.
The screen shows the UID it's looking for.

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
  a computer and check the console for `permission-denied`. That usually means the household
  wasn't set up (step 5).
- Pull to refresh doesn't exist in standalone mode. Instead, force-quit the app and reopen it.
  Pending entries are kept on the phone and retried.
