import { useState } from 'preact/hooks';
import { useLazyCharts } from '../charts/useLazyCharts';
import { LargeTitle, Skeleton } from '../components/Chrome';
import { Segmented } from '../components/controls';
import { Icon } from '../components/Icon';
import { saveProfile, updateMilestone } from '../data/actions';
import { ageDays, phase } from '../data/derived';
import { events, milestones, now, profile } from '../data/store';
import { openSheet } from '../data/ui';
import { ageInDays } from '../domain/age';
import { commandLabel } from '../domain/commands';
import { WEIGH_IN_REMINDER_DAYS } from '../domain/constants';
import { ON_TRACK_LABEL, onTrackStatus, onTrackSummary, targetDates } from '../domain/milestones';
import { nextPhase, PHASES, phaseGatesMet } from '../domain/phase';
import { formatShortDate } from '../domain/time';
import { commandStats, milestoneReadyHint } from '../domain/training';
import type { Milestone, MilestoneStatus, Phase } from '../domain/types';
import { round1, weightSeries, weightStats } from '../domain/weight';

export function Milestones() {
  const ms = milestones.value;
  const age = ageDays.value;
  const summary = onTrackSummary(ms, age);
  return (
    <>
      <LargeTitle
        title="Milestones"
        subtitle={ms.length ? `${summary.onTrack} of ${summary.total} on track` : undefined}
      />
      <main class="screen">
        <Growth />
        <PhaseGate />
        {ms.length === 0 ? (
          <Skeleton lines={4} />
        ) : (
          <>
            {([1, 2, 3, 4] as Phase[]).map((p) => (
              <PhaseGroup
                key={p}
                phase={p}
                items={ms.filter((m) => m.kind === 'milestone' && m.phase === p)}
              />
            ))}
            <Checklist
              title="Off-leash ladder"
              items={ms.filter((m) => m.kind === 'rung')}
              ordered
            />
            <Checklist
              title="Off-leash readiness checklist"
              subtitle="All ticked before rung 5"
              items={ms.filter((m) => m.kind === 'checklist')}
            />
          </>
        )}
      </main>
    </>
  );
}

function Growth() {
  const charts = useLazyCharts();
  const p = profile.value;
  const unit = p?.weightUnit ?? 'lb';
  const series = weightSeries(events.value, unit);
  const stats = weightStats(series, now.value);
  const fmt = (v: number) => `${round1(v)} ${unit}`;
  const signed = (v: number) => `${v > 0 ? '+' : ''}${round1(v)} ${unit}`;
  return (
    <section class="card" aria-labelledby="growth-h">
      <div class="potty-top">
        <h2 id="growth-h" class="card-title">
          Growth
        </h2>
        <button class="btn btn-small" onClick={() => openSheet({ kind: 'weight' })}>
          <Icon name="plus" size={18} /> Log weight
        </button>
      </div>
      {stats.latest ? (
        <>
          <div class="summary-grid">
            <div class="stat">
              <span class="stat-value">{fmt(stats.latest.value)}</span>
              <span class="stat-label">Latest</span>
            </div>
            <div class="stat">
              <span class="stat-value">
                {stats.changeSinceLast === null ? '—' : signed(stats.changeSinceLast)}
              </span>
              <span class="stat-label">Since last</span>
            </div>
            <div class="stat">
              <span class="stat-value">
                {stats.gainPerWeek === null ? '—' : signed(stats.gainPerWeek)}
              </span>
              <span class="stat-label">Per week (4 wk avg)</span>
            </div>
          </div>
          {stats.daysSinceLast !== null && stats.daysSinceLast > WEIGH_IN_REMINDER_DAYS && (
            <p class="hint hint-warn">Last weighed {stats.daysSinceLast} days ago</p>
          )}
          {p && series.length > 1 && charts && (
            <charts.LineChart
              label={`Weight in ${unit} by age in weeks`}
              xLabel="age (weeks)"
              yLabel={`Weight (${unit})`}
              points={series.map((pt) => ({
                x: round1(ageInDays(p.birthDate, pt.at) / 7),
                y: pt.value,
                highlight: pt.event.method === 'vet',
                title: `${formatShortDate(pt.at)}: ${fmt(pt.value)}`,
              }))}
            />
          )}
        </>
      ) : (
        <p class="muted">No weigh-ins yet. Weekly is plenty.</p>
      )}
    </section>
  );
}

function PhaseGate() {
  const p = profile.value;
  const current = phase.value.phase;
  const next = nextPhase(current);
  if (!p || !next || !phaseGatesMet(current, milestones.value)) return null;
  return (
    <section class="card gate-card">
      <p>
        <strong>{PHASES[current].name} gates met.</strong> Move to {PHASES[next].name} (
        {PHASES[next].focus.toLowerCase()})?
      </p>
      <button class="btn btn-primary" onClick={() => saveProfile({ ...p, currentPhase: next })}>
        Move to {PHASES[next].name}
      </button>
    </section>
  );
}

const STATUS_OPTIONS: { value: MilestoneStatus; label: string }[] = [
  { value: 'not_started', label: 'Not yet' },
  { value: 'in_progress', label: 'Working' },
  { value: 'done', label: 'Done' },
];

function PhaseGroup({ phase: ph, items }: { phase: Phase; items: Milestone[] }) {
  if (items.length === 0) return null;
  const info = PHASES[ph];
  return (
    <section aria-labelledby={`phase-${ph}`}>
      <h2 id={`phase-${ph}`} class="section-title">
        {info.name} <span class="muted">· {info.ageGuide} (guide)</span>
      </h2>
      <ul class="ms-list">
        {items.map((m) => (
          <MilestoneItem key={m.id} m={m} />
        ))}
      </ul>
    </section>
  );
}

function MilestoneItem({ m }: { m: Milestone }) {
  const p = profile.value;
  const [open, setOpen] = useState(false);
  const [notes, setNotes] = useState(m.notes);
  const track = onTrackStatus(m, ageDays.value);
  const dates = p ? targetDates(m, p.birthDate) : null;
  const ready = milestoneReadyHint(m, events.value);
  const dateText = dates
    ? dates.from.getTime() === dates.to.getTime()
      ? formatShortDate(dates.from)
      : `${formatShortDate(dates.from)} – ${formatShortDate(dates.to)}`
    : '';
  return (
    <li class="card ms-card">
      <div class="ms-top">
        <span class="ms-title">{m.title}</span>
        {track && <span class={`pill track-${track}`}>{ON_TRACK_LABEL[track]}</span>}
      </div>
      <p class="muted small">
        Target:{' '}
        {m.targetLabel?.toLowerCase().startsWith('before')
          ? m.targetLabel.toLowerCase()
          : m.targetLabel}
        {dateText && ` · ${dateText}`}
        {m.achievedAt && m.status === 'done' && ` · done ${formatShortDate(m.achievedAt)}`}
      </p>
      {ready && <p class="hint">Ready to mark done? The linked commands look solid.</p>}
      <Segmented
        label={`Status for ${m.title}`}
        value={m.status}
        options={STATUS_OPTIONS}
        onChange={(status) => updateMilestone(m, { status })}
      />
      <button class="link-btn" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide details' : m.notes ? 'Notes & stats' : 'Add notes'}
      </button>
      {open && (
        <div class="ms-details">
          {m.commandIds && m.commandIds.length > 0 && (
            <ul class="ms-stats">
              {m.commandIds.map((id) => {
                const s = commandStats(events.value, id);
                return (
                  <li key={id}>
                    “{commandLabel(id)}”:{' '}
                    {s.recentRate === null
                      ? 'not practiced'
                      : `${Math.round(s.recentRate * 100)}% recent`}
                    {s.masteredLocations.length > 0 &&
                      `, ${s.masteredLocations.length} places mastered`}
                  </li>
                );
              })}
            </ul>
          )}
          <textarea
            class="input"
            rows={3}
            aria-label={`Notes for ${m.title}`}
            value={notes}
            maxLength={2000}
            onInput={(e) => setNotes((e.currentTarget as HTMLTextAreaElement).value)}
          />
          <button
            class="btn btn-small"
            disabled={notes === m.notes}
            onClick={() => updateMilestone(m, { notes })}
          >
            Save notes
          </button>
        </div>
      )}
    </li>
  );
}

function Checklist({
  title,
  subtitle,
  items,
  ordered,
}: {
  title: string;
  subtitle?: string;
  items: Milestone[];
  ordered?: boolean;
}) {
  if (items.length === 0) return null;
  const done = items.filter((i) => i.status === 'done').length;
  return (
    <section aria-label={title}>
      <h2 class="section-title">
        {title}{' '}
        <span class="muted">
          · {done}/{items.length}
          {subtitle && ` · ${subtitle}`}
        </span>
      </h2>
      <ul class="card checklist">
        {items.map((m, i) => (
          <li key={m.id}>
            <label class="check-row">
              <input
                type="checkbox"
                checked={m.status === 'done'}
                onChange={(e) =>
                  updateMilestone(m, {
                    status: (e.currentTarget as HTMLInputElement).checked ? 'done' : 'not_started',
                  })
                }
              />
              <span>
                {ordered && <strong>{i + 1}. </strong>}
                {m.title}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
