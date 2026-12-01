import { LargeTitle } from '../components/Chrome';
import { Icon, type IconName } from '../components/Icon';
import { EVENT_META } from '../components/eventMeta';
import {
  ageDays,
  ageLabel,
  dogState,
  napTiming,
  phase,
  pottyPrediction,
  sleepToday,
  todaysMeals,
} from '../data/derived';
import { logMealNow, logScheduledMeal, quickLog, toggleSleep } from '../data/quicklog';
import { displayName, events, now, profile, suggestions } from '../data/store';
import { openSheet } from '../data/ui';
import { SUGGESTIONS_STALE_HOURS } from '../domain/constants';
import { minutesSince } from '../domain/insights';
import { suggestionsAgeHours } from '../domain/potty';
import { sleepTarget } from '../domain/rest';
import { formatDuration, formatSlotTime, formatTime, minutesBetween } from '../domain/time';
import type { EventType } from '../domain/types';
import { commandLabel } from '../domain/commands';

export function Today() {
  const p = profile.value;
  return (
    <>
      <LargeTitle
        title={p?.dogName ?? 'Navy'}
        subtitle={`${ageLabel.value} · ${phase.value.name}`}
      />
      <main class="screen">
        <StatusLine />
        <NextPottyCard />
        <NapCard />
        <SinceLast />
        <MealsStrip />
        <LogButtons />
        <PlanCard />
      </main>
    </>
  );
}

function StatusLine() {
  const s = dogState.value;
  const n = now.value;
  let text = 'Awake';
  let icon: IconName = 'sun';
  if (s.state === 'napping' || s.state === 'sleeping') {
    text = `${s.state === 'napping' ? 'Napping' : 'Asleep for the night'}, ${formatDuration(minutesBetween(s.since, n))}`;
    icon = 'moon';
  } else if (s.since) {
    text = `Awake, ${formatDuration(minutesBetween(s.since, n))}`;
  }
  const stale = s.state !== 'awake' && s.stale;
  return (
    <div class="status-line" role="status">
      <Icon name={icon} size={20} />
      <span>{text}</span>
      {stale && <span class="pill pill-warn">Still asleep? Tap “Woke” to fix</span>}
      <span class="status-phase">{phase.value.focus}</span>
    </div>
  );
}

function NextPottyCard() {
  const pred = pottyPrediction.value;
  const n = now.value;
  const mins = minutesBetween(n, pred.dueAt);
  let headline: string;
  if (pred.reason === 'No potty logged yet') headline = 'Take him out';
  else if (pred.overdue) headline = `Overdue ${formatDuration(-mins)}`;
  else if (mins < 1) headline = 'Due now';
  else headline = `In ${formatDuration(mins)}`;
  return (
    <section
      class={`card potty-card ${pred.overdue ? 'potty-overdue' : ''}`}
      aria-labelledby="potty-h"
    >
      <div class="potty-top">
        <h2 id="potty-h" class="card-kicker">
          Next potty
        </h2>
        <span class="potty-source">{pred.source === 'ai' ? 'From plan' : 'Built-in rules'}</span>
      </div>
      <p class="potty-headline">{headline}</p>
      <p class="potty-reason">
        {pred.reason}
        {pred.reason !== 'No potty logged yet' && ` · ${formatTime(pred.dueAt)}`}
      </p>
    </section>
  );
}

function NapCard() {
  const a = napTiming.value;
  const n = now.value;
  let headline: string | null = null;
  let reason: string | null = null;
  let warn = false;
  if (a.kind === 'unknown') {
    reason = 'Log naps and wake-ups to get nap timing.';
  } else if (a.kind !== 'resting') {
    const awake = formatDuration(a.awakeMin);
    const span = `${a.window.minMin}–${a.window.maxMin} min`;
    const bed = formatTime(a.bedtime);
    switch (a.kind) {
      case 'ok':
        headline = `Nap in ${formatDuration(minutesBetween(n, a.soonAt))}`;
        reason = `Awake ${awake} · ${span} is typical for his age`;
        break;
      case 'soon':
        headline = 'Nap soon';
        reason = `Awake ${awake} · settle him by ${formatTime(a.dueAt)}`;
        break;
      case 'due':
        headline = 'Nap now';
        reason = `Awake ${awake}, past the ${span} window for his age`;
        warn = true;
        break;
      case 'bedtime_soon':
        headline = `Bedtime in ${formatDuration(minutesBetween(n, a.bedtime))}`;
        reason =
          a.awakeMin >= a.window.maxMin
            ? `Usual bedtime ${bed} · awake ${awake}, so going down early is fine`
            : `Usual bedtime ${bed} · keep any nap short`;
        break;
      case 'past_bedtime':
        headline = 'Bedtime';
        reason = `Past his usual ${bed} bedtime · awake ${awake}`;
        warn = true;
        break;
    }
  }
  return (
    <section class={`card nap-card tone-sleep ${warn ? 'nap-due' : ''}`} aria-labelledby="nap-h">
      <h2 id="nap-h" class="card-kicker">
        <Icon name="moon" size={16} /> {a.kind === 'resting' ? 'Sleep' : 'Naps'}
      </h2>
      {headline && <p class="nap-headline">{headline}</p>}
      {reason && <p class="nap-reason">{reason}</p>}
      <SleepMeter />
    </section>
  );
}

function SleepMeter() {
  const total = sleepToday.value;
  const target = sleepTarget(ageDays.value);
  const goal = `${target.minHours}–${target.maxHours} h`;
  if (!total.complete) {
    return (
      <p class="sleep-meter-note">
        Sleep in the last 24 h shows once a full day of naps and nights is logged. Typical for his
        age: {goal}.
      </p>
    );
  }
  if (total.totalMin < 1) {
    return <p class="sleep-meter-note">No naps or nights logged in the last 24 h.</p>;
  }
  const max = target.maxHours * 60;
  const low = total.totalMin < target.minHours * 60;
  return (
    <div class="sleep-meter">
      <div class="sleep-meter-row">
        <span>Sleep, last 24 h</span>
        <strong>{formatDuration(total.totalMin)}</strong>
      </div>
      <div
        class={`sleep-bar ${low ? 'sleep-bar-low' : ''}`}
        role="img"
        aria-label={`${formatDuration(total.totalMin)} of sleep in the last 24 hours; typical for his age is ${goal}`}
      >
        <span style={{ width: `${Math.min(100, (total.totalMin / max) * 100)}%` }} />
        <i style={{ left: `${(target.minHours / target.maxHours) * 100}%` }} />
      </div>
      <p class="sleep-meter-note">
        {low ? `Below the ${goal} typical for his age` : `Typical for his age: ${goal}`}
      </p>
    </div>
  );
}

function SinceLast() {
  const evs = events.value;
  const n = now.value;
  const items: {
    label: string;
    type: EventType;
    pred: (e: { type: EventType; kind?: string }) => boolean;
  }[] = [
    { label: 'Pee', type: 'pee', pred: (e) => e.type === 'pee' },
    { label: 'Poop', type: 'poop', pred: (e) => e.type === 'poop' },
    { label: 'Meal', type: 'ate', pred: (e) => e.type === 'ate' },
    { label: 'Accident', type: 'accident', pred: (e) => e.type === 'accident' },
  ];
  return (
    <section class="since-row" aria-label="Time since last">
      {items.map((it) => {
        const m = minutesSince(evs, it.pred, n);
        return (
          <div class={`since tone-${EVENT_META[it.type].tone}`} key={it.label}>
            <span class="since-label">{it.label}</span>
            <span class="since-value">{m === null ? '—' : formatDuration(m)}</span>
          </div>
        );
      })}
    </section>
  );
}

function MealsStrip() {
  const chips = todaysMeals.value;
  if (chips.length === 0) return null;
  return (
    <section aria-labelledby="meals-h">
      <h2 id="meals-h" class="section-title">
        Meals today
      </h2>
      <div class="meal-strip">
        {chips.map((c, i) => {
          const fed = c.fedEvent;
          const status =
            c.state === 'fed' && fed
              ? `Fed ${formatTime(fed.occurredAt)} · ${displayName(fed.loggedBy)}`
              : c.state === 'next'
                ? 'Next up'
                : c.state === 'missed'
                  ? 'Missed?'
                  : 'Later';
          return (
            <button
              key={c.slot.label + c.slot.time}
              class={`meal-chip meal-${c.state}`}
              disabled={c.state === 'fed'}
              aria-label={`${c.slot.label} ${formatSlotTime(c.slot.time)}: ${status}${c.state === 'fed' ? '' : '. Tap to log now.'}`}
              onClick={() => logScheduledMeal(c.slot, c.scheduledAt, i)}
            >
              <span class="meal-name">
                {c.state === 'fed' && <Icon name="check" size={16} />}
                {c.slot.label}
              </span>
              <span class="meal-time">{formatSlotTime(c.slot.time)}</span>
              <span class="meal-status">{status}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

function LogButton({
  label,
  type,
  onClick,
  icon,
}: {
  label: string;
  type: EventType;
  onClick: () => void;
  icon?: IconName;
}) {
  const meta = EVENT_META[type];
  return (
    <button class={`log-btn tone-${meta.tone}`} onClick={onClick}>
      <span class="log-icon">
        <Icon name={icon ?? meta.icon} size={28} />
      </span>
      <span class="log-label">{label}</span>
    </button>
  );
}

function LogButtons() {
  const s = dogState.value.state;
  return (
    <section aria-label="Log">
      <div class="log-grid">
        <LogButton label="Pee" type="pee" onClick={() => quickLog('pee')} />
        <LogButton label="Poop" type="poop" onClick={() => quickLog('poop')} />
        <LogButton label="Ate" type="ate" onClick={logMealNow} />
        <LogButton
          label="Accident"
          type="accident"
          onClick={() => openSheet({ kind: 'accident' })}
        />
        <LogButton label="Drank a lot" type="drank_a_lot" onClick={() => quickLog('drank_a_lot')} />
        <LogButton
          label={s === 'napping' ? 'Woke from nap' : 'Nap'}
          type="nap_start"
          icon={s === 'napping' ? 'sun' : 'moon'}
          onClick={() => toggleSleep('nap')}
        />
        <LogButton
          label={s === 'sleeping' ? 'Woke up for the day' : 'Bedtime'}
          type="sleep_start"
          icon={s === 'sleeping' ? 'sun' : 'bed'}
          onClick={() => toggleSleep('sleep')}
        />
        <LogButton
          label="Training"
          type="training"
          onClick={() => openSheet({ kind: 'training' })}
        />
        <LogButton
          label="Socialization"
          type="socialization"
          onClick={() => openSheet({ kind: 'socialization' })}
        />
      </div>
      <button class="btn btn-ghost small-action" onClick={() => openSheet({ kind: 'weight' })}>
        <Icon name="scale" size={18} /> Log weight
      </button>
    </section>
  );
}

function PlanCard() {
  const s = suggestions.value;
  const n = now.value;
  if (!s) {
    return (
      <section class="card plan-card plan-empty">
        <h2 class="card-kicker">Today's plan</h2>
        <p class="muted">No suggestions yet. Next potty uses the built-in rules.</p>
      </section>
    );
  }
  const age = suggestionsAgeHours(s, n);
  const stale = age > SUGGESTIONS_STALE_HOURS;
  return (
    <section class="card plan-card" aria-labelledby="plan-h">
      <div class="potty-top">
        <h2 id="plan-h" class="card-kicker">
          <Icon name="sparkle" size={16} /> Today's plan
        </h2>
        <span class={`pill ${stale ? 'pill-warn' : ''}`}>
          {stale ? 'Stale · ' : ''}generated {formatDuration(age * 60)} ago
        </span>
      </div>
      <p>{s.summary}</p>
      {s.pottySchedule.length > 0 && (
        <>
          <h3 class="mini-title">Potty times</h3>
          <ul class="plan-list">
            {s.pottySchedule.map((p) => (
              <li key={p.time}>
                <strong>{formatSlotTime(p.time)}</strong> {p.reason}
              </li>
            ))}
          </ul>
        </>
      )}
      {s.napWindows.length > 0 && (
        <>
          <h3 class="mini-title">Nap windows</h3>
          <p>
            {s.napWindows
              .map((w) => `${formatSlotTime(w.start)}–${formatSlotTime(w.end)}`)
              .join(', ')}
          </p>
        </>
      )}
      {s.trainingFocus.length > 0 && (
        <>
          <h3 class="mini-title">Training focus</h3>
          <ul class="plan-list">
            {s.trainingFocus.map((t) => (
              <li key={t.commandId}>
                <strong>{commandLabel(t.commandId)}</strong> {t.why}
              </li>
            ))}
          </ul>
        </>
      )}
      {s.feedingNotes && (
        <>
          <h3 class="mini-title">Feeding</h3>
          <p>{s.feedingNotes}</p>
        </>
      )}
      {s.weightNote && (
        <>
          <h3 class="mini-title">Weight</h3>
          <p>{s.weightNote}</p>
        </>
      )}
      {s.watchouts.length > 0 && (
        <>
          <h3 class="mini-title">Watch for</h3>
          <ul class="plan-list watchouts">
            {s.watchouts.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
