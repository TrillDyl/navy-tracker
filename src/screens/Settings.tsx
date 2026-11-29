import { useEffect, useState } from 'preact/hooks';
import { Segmented } from '../components/controls';
import { Icon } from '../components/Icon';
import { saveFeedingSchedule, saveProfile } from '../data/actions';
import { exportCsv, exportJson, shareCsv } from '../data/export';
import { chooseMember, leaveHousehold, memberId, setupLink } from '../data/session';
import { displayName, lastSyncAt, profile } from '../data/store';
import { showToast } from '../data/ui';
import { sortSlots } from '../domain/meals';
import { PHASES } from '../domain/phase';
import { formatShortDate, formatSlotTime, formatTime } from '../domain/time';
import type { FeedingSlot, Phase, Profile } from '../domain/types';

export function Settings() {
  const p = profile.value;
  return (
    <>
      <header class="nav-bar">
        <a class="nav-back" href="#/today">
          <Icon name="chevronLeft" /> Today
        </a>
        <h1 class="nav-title">Settings</h1>
        <span class="nav-spacer" />
      </header>
      <main class="screen">
        {p ? (
          <>
            <ProfileForm p={p} key={JSON.stringify(p)} />
            <ScheduleEditor p={p} key={`s-${JSON.stringify(p.feedingSchedule)}`} />
          </>
        ) : (
          <p class="muted">Profile not found. Run the setup script (see SETUP.md).</p>
        )}
        <ThisPhone />
        <ExportSection />
        <About />
      </main>
    </>
  );
}

function ProfileForm({ p }: { p: Profile }) {
  const [draft, setDraft] = useState(p);
  const dirty = JSON.stringify(draft) !== JSON.stringify(p);
  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setDraft({ ...draft, [k]: v });
  return (
    <section class="card form" aria-labelledby="profile-h">
      <h2 id="profile-h" class="card-title">
        Profile
      </h2>
      <label class="field">
        <span class="field-label">Dog's name</span>
        <input
          class="input"
          value={draft.dogName}
          maxLength={50}
          onInput={(e) => set('dogName', (e.currentTarget as HTMLInputElement).value)}
        />
      </label>
      <div class="field-row">
        <label class="field">
          <span class="field-label">Born</span>
          <input
            class="input"
            type="date"
            value={draft.birthDate}
            onInput={(e) => set('birthDate', (e.currentTarget as HTMLInputElement).value)}
          />
        </label>
        <label class="field">
          <span class="field-label">Came home</span>
          <input
            class="input"
            type="date"
            value={draft.homeDate}
            onInput={(e) => set('homeDate', (e.currentTarget as HTMLInputElement).value)}
          />
        </label>
      </div>
      {Object.entries(draft.members).map(([uid, name]) => (
        <label class="field" key={uid}>
          <span class="field-label">Display name{uid === memberId.value ? ' (you)' : ''}</span>
          <input
            class="input"
            value={name}
            maxLength={30}
            onInput={(e) =>
              set('members', {
                ...draft.members,
                [uid]: (e.currentTarget as HTMLInputElement).value,
              })
            }
          />
        </label>
      ))}
      <div class="field">
        <span class="field-label">Weight unit</span>
        <Segmented
          label="Weight unit"
          value={draft.weightUnit}
          onChange={(v) => set('weightUnit', v)}
          options={[
            { value: 'lb', label: 'lb' },
            { value: 'kg', label: 'kg' },
          ]}
        />
      </div>
      <div class="field">
        <span class="field-label">Training phase</span>
        <Segmented
          label="Training phase"
          value={draft.currentPhase}
          onChange={(v) => set('currentPhase', v as Phase)}
          options={([1, 2, 3, 4] as Phase[]).map((n) => ({ value: n, label: String(n) }))}
        />
        <span class="muted small">{PHASES[draft.currentPhase].focus}</span>
      </div>
      <button
        class="btn btn-primary"
        disabled={!dirty}
        onClick={() => {
          saveProfile(draft);
          showToast({ message: 'Profile saved' }, 2500);
        }}
      >
        Save profile
      </button>
    </section>
  );
}

function ScheduleEditor({ p }: { p: Profile }) {
  const [slots, setSlots] = useState<FeedingSlot[]>(p.feedingSchedule);
  const dirty = JSON.stringify(slots) !== JSON.stringify(p.feedingSchedule);
  const valid = slots.every((s) => s.label.trim() && /^\d{2}:\d{2}$/.test(s.time));
  const patch = (i: number, s: Partial<FeedingSlot>) =>
    setSlots(slots.map((x, j) => (j === i ? { ...x, ...s } : x)));
  const history = [...p.feedingScheduleHistory].reverse().slice(0, 4);
  return (
    <section class="card form" aria-labelledby="sched-h">
      <h2 id="sched-h" class="card-title">
        Feeding schedule
      </h2>
      <p class="muted small">Changes take effect from today. Past days keep their old schedule.</p>
      <ul class="sched-list">
        {slots.map((s, i) => (
          <li class="sched-row" key={i}>
            <input
              class="input"
              aria-label={`Meal ${i + 1} name`}
              value={s.label}
              maxLength={20}
              onInput={(e) => patch(i, { label: (e.currentTarget as HTMLInputElement).value })}
            />
            <input
              class="input time-input"
              type="time"
              aria-label={`Meal ${i + 1} time`}
              value={s.time}
              onInput={(e) => patch(i, { time: (e.currentTarget as HTMLInputElement).value })}
            />
            <button
              class="icon-btn"
              aria-label={`Remove ${s.label || `meal ${i + 1}`}`}
              onClick={() => setSlots(slots.filter((_, j) => j !== i))}
              disabled={slots.length <= 1}
            >
              <Icon name="trash" size={20} />
            </button>
          </li>
        ))}
      </ul>
      <div class="row-between">
        <button
          class="btn btn-ghost"
          disabled={slots.length >= 6}
          onClick={() => setSlots([...slots, { label: 'Snack', time: '15:00' }])}
        >
          <Icon name="plus" size={18} /> Add meal
        </button>
        <button
          class="btn btn-primary"
          disabled={!dirty || !valid}
          onClick={() => {
            saveFeedingSchedule(p, sortSlots(slots.map((s) => ({ ...s, label: s.label.trim() }))));
            showToast({ message: 'Schedule saved from today' }, 2500);
          }}
        >
          Save schedule
        </button>
      </div>
      {history.length > 0 && (
        <details class="sched-history">
          <summary>Schedule history</summary>
          <ul>
            {history.map((v) => (
              <li key={v.effectiveDate}>
                From {v.effectiveDate}:{' '}
                {v.schedule.map((s) => `${s.label} ${formatSlotTime(s.time)}`).join(', ')}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function ExportSection() {
  const [busy, setBusy] = useState<'json' | 'csv' | null>(null);
  return (
    <section class="card form" aria-labelledby="export-h">
      <h2 id="export-h" class="card-title">
        Export
      </h2>
      <p class="muted small">
        Copy everything as JSON (handy for pasting into Claude) or save a CSV.
      </p>
      <div class="row-between">
        <button
          class="btn"
          disabled={busy !== null}
          onClick={async () => {
            setBusy('json');
            try {
              await navigator.clipboard.writeText(await exportJson());
              showToast({ message: 'All data copied as JSON' }, 3000);
            } catch (e) {
              showToast({ message: `Copy failed: ${(e as Error).message}`, tone: 'error' });
            } finally {
              setBusy(null);
            }
          }}
        >
          {busy === 'json' ? 'Copying…' : 'Copy JSON'}
        </button>
        <button
          class="btn"
          disabled={busy !== null}
          onClick={async () => {
            setBusy('csv');
            try {
              await shareCsv(await exportCsv());
            } catch (e) {
              if ((e as Error).name !== 'AbortError') {
                showToast({ message: `CSV failed: ${(e as Error).message}`, tone: 'error' });
              }
            } finally {
              setBusy(null);
            }
          }}
        >
          {busy === 'csv' ? 'Preparing…' : 'Save CSV'}
        </button>
      </div>
    </section>
  );
}

function About() {
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const sync = lastSyncAt.value;
  return (
    <section class="card form" aria-labelledby="about-h">
      <h2 id="about-h" class="card-title">
        About
      </h2>
      <p class="small">
        Version {__APP_VERSION__} · built {__BUILD_DATE__}
      </p>
      <p class="small">
        Last synced:{' '}
        {sync ? `${formatTime(sync)}, ${formatShortDate(sync)}` : 'not yet this session'}
      </p>
    </section>
  );
}

function ThisPhone() {
  const [confirmLeave, setConfirmLeave] = useState(false);
  return (
    <section class="card form" aria-labelledby="phone-h">
      <h2 id="phone-h" class="card-title">
        This phone
      </h2>
      <div class="row-between">
        <p>
          Logging as <strong>{displayName(memberId.value)}</strong>
        </p>
        <button class="btn btn-small" onClick={() => chooseMember(null)}>
          Switch
        </button>
      </div>
      <p class="muted small">
        To set up another phone, send it the setup link. Anyone with the link can see and change
        Navy's log, so only send it to each other.
      </p>
      <button
        class="btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(setupLink() ?? '');
            showToast({ message: 'Setup link copied' }, 2500);
          } catch (e) {
            showToast({ message: `Copy failed: ${(e as Error).message}`, tone: 'error' });
          }
        }}
      >
        Copy setup link
      </button>
      {confirmLeave ? (
        <div class="row-between">
          <span class="small">Remove Navy from this phone? The log itself stays.</span>
          <button class="btn btn-small" onClick={() => setConfirmLeave(false)}>
            Cancel
          </button>
          <button class="btn btn-small btn-danger" onClick={leaveHousehold}>
            Remove
          </button>
        </div>
      ) : (
        <button class="btn btn-danger" onClick={() => setConfirmLeave(true)}>
          Remove from this phone
        </button>
      )}
    </section>
  );
}
