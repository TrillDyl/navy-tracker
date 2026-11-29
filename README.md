# Navy Tracker

A small shared app for logging Navy's day (potty, meals, sleep, training, socialization and
weight) and tracking his training plan. It's built for two iPhones as a home-screen web app.

- **Live:** https://trilldyl.github.io/navy-tracker/
- **First-time setup:** see [SETUP.md](SETUP.md)

The code is public; the data is not. Everything is stored in Firebase, and only the two household
members can read or write it (enforced by [`firestore.rules`](firestore.rules)).

## Stack

| Piece   | Choice                                                                                                                |
| ------- | --------------------------------------------------------------------------------------------------------------------- |
| UI      | [Preact](https://preactjs.com) + [@preact/signals](https://preactjs.com/guide/v10/signals), TypeScript (strict), Vite |
| PWA     | `vite-plugin-pwa` (precached app shell, works offline, no push)                                                       |
| Data    | Firestore with a persistent local cache (offline logging), realtime listeners                                         |
| Auth    | Firebase Auth, email + password, IndexedDB persistence                                                                |
| Hosting | GitHub Pages via Actions on every push to `main`                                                                      |
| Tests   | Vitest (domain logic) and `@firebase/rules-unit-testing` (rules, on the emulator)                                     |

There's no UI framework, chart library or date library. Charts are small hand-written SVG
components, loaded lazily.

## Develop

You need Node 22+, the Firebase CLI (`npm i -g firebase-tools`) and Java 21 for the emulators.

```bash
npm install
npm run emulators      # terminal 1: Firestore + Auth emulators (UI on :4000)
npm run seed           # loads ~3 days of sample data into the emulator only
npm run dev:emu        # terminal 2: app against the emulators → http://localhost:5173/navy-tracker/
```

Emulator sign-ins: `dylan@navy.test` or `emma@navy.test`, password `navy-dev-1234`. These only
exist in the local emulator.

| Command                                                 | What it does                                             |
| ------------------------------------------------------- | -------------------------------------------------------- |
| `npm test`                                              | Unit tests for the time logic (America/New_York)         |
| `npm run rules:ci`                                      | Starts the Firestore emulator and runs the rules tests   |
| `npm run test:rules`                                    | Rules tests against an emulator that's already running   |
| `npm run lint` / `npm run typecheck` / `npm run format` | ESLint, `tsc` and Prettier                               |
| `npm run build`                                         | Production build to `dist/`                              |
| `npm run icons`                                         | Regenerates the icon set from `public/icon.svg`          |
| `npm run setup:household`                               | One-time admin setup for the real project (see SETUP.md) |

## Layout

```
src/
  domain/      pure logic + unit tests: age, phases, potty prediction, meals, sleep pairing,
               weight, training stats, milestones, insights
  data/        Firestore listeners and writes, derived signals, quick-log, export
  screens/     Today, History, Training, Milestones (with Growth), Settings, Sign-in
  components/  tab bar, bottom sheets, toast, icons, controls
  charts/      lazy-loaded SVG charts
scripts/       emulator seed + one-time household setup
tests/rules/   Firestore security-rules tests
```

## Data model (`households/navy/…`)

- `households/navy` holds `{ memberUids }`. It's read-only from the app, so nobody can add a third
  member from a phone.
- `meta/profile` holds the dog's name, birth and home dates, members' display names, weight unit,
  `feedingSchedule`, `feedingScheduleHistory` (so past days keep the schedule they had) and
  `currentPhase`.
- `events/{id}` has one document per log entry, with type-specific fields. It uses client-generated
  ids, which makes offline undo and edit work, and soft delete (`deleted: true`).
- `milestones/{id}` holds the training plan's milestones, off-leash ladder rungs and readiness
  checklist, each with its status.
- `suggestions/current` and `suggestionHistory/{id}` hold AI suggestions. Only the private data
  pipeline writes them.

All timestamps are stored in UTC and shown in the phone's local time.

## How "Next potty" works

The prediction is the earliest of several triggers: waking, a meal, a big drink, the gap since the
last potty while awake, the next scheduled meal, and the holding limit (about age in months + 1
hours, capped at 8). A trigger stops counting once a potty is logged after it.

The rules come from the latest AI suggestions when they're under 36 hours old. Otherwise the
built-in defaults in [`src/domain/constants.ts`](src/domain/constants.ts) apply.
