import { useMemo, useState } from 'preact/hooks';
import { useLazyCharts } from '../charts/useLazyCharts';
import { LargeTitle, Skeleton, Empty } from '../components/Chrome';
import { Chip } from '../components/controls';
import { describeEvent, EVENT_META } from '../components/eventMeta';
import { Icon } from '../components/Icon';
import { SwipeRow } from '../components/SwipeRow';
import { restore, softDelete } from '../data/actions';
import { useEventsAround } from '../data/history';
import { displayName, events, now, profile } from '../data/store';
import { openSheet, showToast } from '../data/ui';
import {
  accidentsPerDay,
  daySummary,
  isPeeLike,
  isPoopLike,
  isWake,
  longestDryStretch,
  medianInterval,
  sleepPerDay,
} from '../domain/insights';
import { pairSleep } from '../domain/sleep';
import {
  addDays,
  calendarDaysBetween,
  dateKey,
  formatDayLabel,
  formatDuration,
  formatTime,
  parseDateKey,
  startOfDay,
} from '../domain/time';
import type { EventType, PuppyEvent } from '../domain/types';

type Filter = 'potty' | 'accident' | 'meals' | 'sleep' | 'training' | 'social' | 'weight';
const FILTERS: { id: Filter; label: string; types: EventType[] }[] = [
  { id: 'potty', label: 'Potty', types: ['pee', 'poop'] },
  { id: 'accident', label: 'Accidents', types: ['accident'] },
  { id: 'meals', label: 'Meals', types: ['ate', 'drank_a_lot'] },
  { id: 'sleep', label: 'Sleep', types: ['nap_start', 'nap_end', 'sleep_start', 'sleep_end'] },
  { id: 'training', label: 'Training', types: ['training'] },
  { id: 'social', label: 'Social', types: ['socialization'] },
  { id: 'weight', label: 'Weight', types: ['weight'] },
];

type Row =
  | { kind: 'event'; at: Date; event: PuppyEvent }
  | {
      kind: 'sleep';
      at: Date;
      sleepKind: 'nap' | 'sleep';
      start: PuppyEvent | null;
      end: PuppyEvent | null;
      durationMin: number | null;
    };

export function History() {
  const [day, setDay] = useState(() => startOfDay(new Date()));
  const [filters, setFilters] = useState<Set<Filter>>(new Set());
  const { events: around, loading } = useEventsAround(day);
  const unit = profile.value?.weightUnit ?? 'lb';
  const n = now.value;
  const isToday = calendarDaysBetween(day, n) === 0;
  const key = dateKey(day);

  const rows = useMemo(() => {
    const live = around.filter((e) => !e.deleted);
    const allowed = filters.size
      ? new Set(FILTERS.filter((f) => filters.has(f.id)).flatMap((f) => f.types))
      : null;
    const out: Row[] = [];
    const sleepTypes = new Set(['nap_start', 'nap_end', 'sleep_start', 'sleep_end']);
    if (!allowed || allowed.has('nap_start')) {
      for (const i of pairSleep(live)) {
        const anchor = (i.start ?? i.end) as PuppyEvent;
        const onDay =
          (i.start && dateKey(i.start.occurredAt) === key) ||
          (i.end && dateKey(i.end.occurredAt) === key);
        if (!onDay) continue;
        out.push({
          kind: 'sleep',
          at: anchor.occurredAt,
          sleepKind: i.kind,
          start: i.start,
          end: i.end,
          durationMin: i.durationMin,
        });
      }
    }
    for (const e of live) {
      if (sleepTypes.has(e.type) || dateKey(e.occurredAt) !== key) continue;
      if (allowed && !allowed.has(e.type)) continue;
      out.push({ kind: 'event', at: e.occurredAt, event: e });
    }
    return out.sort((a, b) => b.at.getTime() - a.at.getTime());
  }, [around, filters, key]);

  const summary = useMemo(() => daySummary(around, day), [around, day]);

  const toggleFilter = (f: Filter) =>
    setFilters((s) => {
      const next = new Set(s);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  const del = (e: PuppyEvent, label: string) => {
    softDelete(e.id);
    showToast({ message: `${label} deleted`, onUndo: () => restore(e.id) });
  };

  return (
    <>
      <LargeTitle title="History" />
      <main class="screen">
        <div class="day-nav">
          <button
            class="icon-btn"
            aria-label="Previous day"
            onClick={() => setDay(addDays(day, -1))}
          >
            <Icon name="chevronLeft" />
          </button>
          <label class="day-picker">
            <span class="day-label">{formatDayLabel(day, n)}</span>
            <input
              type="date"
              class="day-input"
              aria-label="Pick a day"
              value={key}
              max={dateKey(n)}
              onInput={(e) => {
                const v = (e.currentTarget as HTMLInputElement).value;
                if (v) setDay(parseDateKey(v));
              }}
            />
          </label>
          <button
            class="icon-btn"
            aria-label="Next day"
            disabled={isToday}
            onClick={() => setDay(addDays(day, 1))}
          >
            <Icon name="chevronRight" />
          </button>
        </div>

        <div class="summary-grid summary-day" aria-label="Day summary">
          <Stat label="Pees" value={summary.pees} />
          <Stat label="Poops" value={summary.poops} />
          <Stat label="Accidents" value={summary.accidents} warn={summary.accidents > 0} />
          <Stat label="Meals" value={summary.meals} />
          <Stat label="Naps" value={formatDuration(summary.napMin)} />
          <Stat label="Night" value={summary.nightMin ? formatDuration(summary.nightMin) : '—'} />
          <Stat label="Training" value={`${summary.trainingMin} min`} />
        </div>

        <div class="chip-row filter-row" role="group" aria-label="Filter by type">
          {FILTERS.map((f) => (
            <Chip key={f.id} selected={filters.has(f.id)} onClick={() => toggleFilter(f.id)}>
              {f.label}
            </Chip>
          ))}
        </div>

        {loading ? (
          <Skeleton lines={5} />
        ) : rows.length === 0 ? (
          <Empty
            icon="list"
            title={filters.size ? 'Nothing matches' : 'Nothing logged'}
            body={
              isToday ? 'Entries from Today show up here as you log them.' : 'No entries this day.'
            }
          />
        ) : (
          <ul class="timeline">
            {rows.map((r) =>
              r.kind === 'sleep' ? (
                <SleepRow key={`s-${(r.start ?? r.end)?.id}`} row={r} />
              ) : (
                <EventRow key={r.event.id} e={r.event} unit={unit} onDelete={del} />
              ),
            )}
          </ul>
        )}

        <Insights />
      </main>
    </>
  );
}

function Stat({ label, value, warn }: { label: string; value: string | number; warn?: boolean }) {
  return (
    <div class={`stat ${warn ? 'stat-warn' : ''}`}>
      <span class="stat-value">{value}</span>
      <span class="stat-label">{label}</span>
    </div>
  );
}

function EventRow({
  e,
  unit,
  onDelete,
}: {
  e: PuppyEvent;
  unit: 'lb' | 'kg';
  onDelete: (e: PuppyEvent, label: string) => void;
}) {
  const meta = EVENT_META[e.type];
  const { title, detail } = describeEvent(e, unit);
  return (
    <SwipeRow
      label={`${title} at ${formatTime(e.occurredAt)}`}
      onTap={() => openSheet({ kind: 'edit', eventId: e.id })}
      onDelete={() => onDelete(e, title)}
    >
      <span class={`row-icon tone-${meta.tone}`}>
        <Icon name={meta.icon} size={20} />
      </span>
      <span class="row-main">
        <span class="row-title">{title}</span>
        {(detail || e.note) && (
          <span class="row-detail">{[detail, e.note].filter(Boolean).join(' · ')}</span>
        )}
      </span>
      <span class="row-meta">
        <span class="row-time">{formatTime(e.occurredAt)}</span>
        <span class="row-who">{displayName(e.loggedBy)}</span>
      </span>
    </SwipeRow>
  );
}

function SleepRow({ row }: { row: Extract<Row, { kind: 'sleep' }> }) {
  const title = row.sleepKind === 'nap' ? 'Nap' : 'Night';
  const range = `${row.start ? formatTime(row.start.occurredAt) : '?'} – ${row.end ? formatTime(row.end.occurredAt) : 'not ended'}`;
  const target = (row.end ?? row.start) as PuppyEvent;
  const who = [row.start?.loggedBy, row.end?.loggedBy].filter(Boolean).map(displayName);
  return (
    <SwipeRow
      label={`${title} ${range}`}
      onTap={() => openSheet({ kind: 'edit', eventId: target.id })}
      onDelete={() => {
        // Deleting a pair deletes both halves; undo restores both.
        const ids = [row.start?.id, row.end?.id].filter((x): x is string => !!x);
        ids.forEach((id) => softDelete(id));
        showToast({ message: `${title} deleted`, onUndo: () => ids.forEach((id) => restore(id)) });
      }}
    >
      <span class="row-icon tone-sleep">
        <Icon name={row.sleepKind === 'nap' ? 'moon' : 'bed'} size={20} />
      </span>
      <span class="row-main">
        <span class="row-title">
          {title}
          {row.durationMin !== null && ` · ${formatDuration(row.durationMin)}`}
        </span>
        <span class="row-detail">
          {range}
          {[row.start?.note, row.end?.note].filter(Boolean).map((n) => ` · ${n}`)}
        </span>
      </span>
      <span class="row-meta">
        <span class="row-time">{formatTime((row.start ?? row.end)!.occurredAt)}</span>
        <span class="row-who">{Array.from(new Set(who)).join(', ')}</span>
      </span>
    </SwipeRow>
  );
}

function Insights() {
  const charts = useLazyCharts();
  const evs = events.value;
  const n = now.value;
  const p = profile.value;
  const data = useMemo(() => {
    const since = p ? parseDateKey(p.homeDate) : addDays(n, -14);
    return {
      accidents: accidentsPerDay(evs, n, 14),
      sleep: sleepPerDay(evs, n, 14),
      wakeToPee: medianInterval(evs, isWake, isPeeLike),
      eatToPoop: medianInterval(evs, (e) => e.type === 'ate', isPoopLike),
      dry: longestDryStretch(evs, n, since),
    };
    // Recompute when events change or the day rolls over.
  }, [evs, dateKey(n), p?.homeDate]);
  const dayLabel = (d: Date) => new Intl.DateTimeFormat(undefined, { weekday: 'narrow' }).format(d);
  const fullLabel = (d: Date) =>
    new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(d);

  return (
    <section class="insights" aria-labelledby="insights-h">
      <h2 id="insights-h" class="section-title">
        Insights
      </h2>
      <div class="summary-grid">
        <Stat
          label="Wake → pee (median)"
          value={data.wakeToPee === null ? '—' : formatDuration(data.wakeToPee)}
        />
        <Stat
          label="Eat → poop (median)"
          value={data.eatToPoop === null ? '—' : formatDuration(data.eatToPoop)}
        />
        <Stat
          label={data.dry.ongoing ? 'Dry stretch (current)' : 'Longest dry stretch'}
          value={formatDuration(data.dry.minutes)}
        />
      </div>
      {charts ? (
        <>
          <div class="card chart-card">
            <h3 class="mini-title">Accidents per day · last 14 days</h3>
            <charts.BarChart
              label="Accidents per day"
              tone="accident"
              bars={data.accidents.map((a) => ({
                label: dayLabel(a.day),
                value: a.count,
                title: fullLabel(a.day),
              }))}
            />
          </div>
          <div class="card chart-card">
            <h3 class="mini-title">Total sleep per day · last 14 days</h3>
            <charts.BarChart
              label="Total sleep per day"
              tone="sleep"
              formatValue={(m) => formatDuration(m)}
              bars={data.sleep.map((a) => ({
                label: dayLabel(a.day),
                value: a.minutes,
                title: fullLabel(a.day),
              }))}
            />
          </div>
        </>
      ) : (
        <Skeleton lines={2} />
      )}
    </section>
  );
}
