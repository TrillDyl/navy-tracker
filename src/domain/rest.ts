import {
  AWAKE_WINDOWS,
  BEDTIME_LOOKBACK_DAYS,
  BEDTIME_SOON_MIN,
  DAY,
  DEFAULT_BEDTIME,
  HOUR,
  MINUTE,
  PAST_BEDTIME_HOURS,
  SLEEP_TARGETS,
  STALE_AWAKE_HOURS,
} from './constants';
import { currentState, pairSleep } from './sleep';
import { addDays, median, minutesBetween, startOfDay } from './time';
import type { PuppyEvent } from './types';

export interface AwakeWindow {
  minMin: number;
  maxMin: number;
}

function byAge<T extends { untilWeeks: number }>(rows: T[], ageDays: number): T {
  const weeks = Math.max(0, ageDays) / 7;
  return rows.find((r) => weeks < r.untilWeeks) ?? (rows[rows.length - 1] as T);
}

export function awakeWindow(ageDays: number): AwakeWindow {
  const { minMin, maxMin } = byAge(AWAKE_WINDOWS, ageDays);
  return { minMin, maxMin };
}

export function sleepTarget(ageDays: number): { minHours: number; maxHours: number } {
  const { minHours, maxHours } = byAge(SLEEP_TARGETS, ageDays);
  return { minHours, maxHours };
}

/** Minutes after midnight; times before noon count as after midnight (24:00+). */
function bedMinutes(d: Date): number {
  const m = d.getHours() * 60 + d.getMinutes();
  return m < 12 * 60 ? m + 24 * 60 : m;
}

/** Median bedtime over recent nights, as minutes after the evening's midnight. */
export function usualBedtimeMin(events: PuppyEvent[], now: Date): number {
  const since = now.getTime() - BEDTIME_LOOKBACK_DAYS * DAY;
  const starts = events
    .filter(
      (e) =>
        !e.deleted &&
        e.type === 'sleep_start' &&
        e.occurredAt <= now &&
        e.occurredAt.getTime() >= since,
    )
    .map((e) => bedMinutes(e.occurredAt));
  const [h, m] = DEFAULT_BEDTIME.split(':').map(Number);
  return Math.round(median(starts) ?? (h ?? 22) * 60 + (m ?? 0));
}

/** Tonight's usual bedtime; after midnight it's still last night's until noon. */
export function bedtimeFor(now: Date, bedtimeMin: number): Date {
  const evening = now.getHours() < 12 ? addDays(startOfDay(now), -1) : startOfDay(now);
  return new Date(evening.getTime() + bedtimeMin * MINUTE);
}

export type NapAdvice =
  /** He's asleep; nap timing restarts when he wakes. */
  | { kind: 'resting' }
  /** No wake-up logged yet, or none for so long that logging has lapsed. */
  | { kind: 'unknown' }
  | {
      kind: 'ok' | 'soon' | 'due' | 'bedtime_soon' | 'past_bedtime';
      awakeMin: number;
      window: AwakeWindow;
      /** When the awake window starts closing (nap soon) and when it's over (nap now). */
      soonAt: Date;
      dueAt: Date;
      bedtime: Date;
    };

/**
 * Whether he should be heading for a nap, from how long he's been awake against the
 * window for his age. Near his usual bedtime it points at bedtime instead, and for a few
 * hours after it, being awake shows as past bedtime.
 */
export function napAdvice(events: PuppyEvent[], now: Date, ageDays: number): NapAdvice {
  const state = currentState(events, now);
  if (state.state !== 'awake') return state.stale ? { kind: 'unknown' } : { kind: 'resting' };
  if (!state.since) return { kind: 'unknown' };

  const window = awakeWindow(ageDays);
  const awakeMin = minutesBetween(state.since, now);
  if (awakeMin > STALE_AWAKE_HOURS * 60) return { kind: 'unknown' };
  const soonAt = new Date(state.since.getTime() + window.minMin * MINUTE);
  const dueAt = new Date(state.since.getTime() + window.maxMin * MINUTE);
  const bedtime = bedtimeFor(now, usualBedtimeMin(events, now));
  const toBed = minutesBetween(now, bedtime);
  const base = { awakeMin, window, soonAt, dueAt, bedtime };

  if (toBed <= 0 && -toBed <= PAST_BEDTIME_HOURS * 60) return { kind: 'past_bedtime', ...base };
  if (toBed > 0 && toBed <= BEDTIME_SOON_MIN) return { kind: 'bedtime_soon', ...base };
  if (awakeMin >= window.maxMin) return { kind: 'due', ...base };
  if (awakeMin >= window.minMin) return { kind: 'soon', ...base };
  return { kind: 'ok', ...base };
}

export interface SleepTotal {
  totalMin: number;
  /** False until sleep logging reaches back (within an hour) a full 24 hours. */
  complete: boolean;
}

/**
 * Minutes asleep (naps plus night) in the 24 hours before `now`. A nap or night still in
 * progress counts up to now unless it looks forgotten; halves with no matching start or
 * end are skipped.
 */
export function sleepLast24h(events: PuppyEvent[], now: Date): SleepTotal {
  const from = now.getTime() - DAY;
  const state = currentState(events, now);
  const ongoingId = state.state !== 'awake' && !state.stale ? state.startEvent.id : null;
  let total = 0;
  for (const iv of pairSleep(events.filter((e) => e.occurredAt <= now))) {
    if (!iv.start) continue;
    const end = iv.end?.occurredAt.getTime() ?? (iv.start.id === ongoingId ? now.getTime() : null);
    if (end === null) continue;
    const overlap = Math.min(end, now.getTime()) - Math.max(iv.start.occurredAt.getTime(), from);
    if (overlap > 0) total += overlap;
  }
  const first = events
    .filter((e) => !e.deleted && /^(nap|sleep)_/.test(e.type))
    .reduce<number | null>((min, e) => {
      const t = e.occurredAt.getTime();
      return min === null || t < min ? t : min;
    }, null);
  return { totalMin: total / MINUTE, complete: first !== null && first <= from + HOUR };
}
