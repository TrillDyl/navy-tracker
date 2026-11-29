import { DUPLICATE_WINDOW_MIN, MINUTE } from './constants';
import { pairSleep } from './sleep';
import { addDays, dateKey, median, minutesBetween, startOfDay } from './time';
import type { EventType, PuppyEvent } from './types';

const live = (events: PuppyEvent[]) =>
  events.filter((e) => !e.deleted).sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());

export interface DaySummary {
  pees: number;
  poops: number;
  accidents: number;
  meals: number;
  napMin: number;
  nightMin: number;
  trainingMin: number;
}

/**
 * Totals for one local day. Naps count on the day they start; a night counts on the day it
 * ends (the morning he woke up).
 */
export function daySummary(events: PuppyEvent[], day: Date): DaySummary {
  const key = dateKey(day);
  const today = live(events).filter((e) => dateKey(e.occurredAt) === key);
  const count = (t: EventType) => today.filter((e) => e.type === t).length;
  let napMin = 0;
  let nightMin = 0;
  for (const i of pairSleep(events)) {
    if (i.durationMin === null || !i.start || !i.end) continue;
    if (i.kind === 'nap' && dateKey(i.start.occurredAt) === key) napMin += i.durationMin;
    if (i.kind === 'sleep' && dateKey(i.end.occurredAt) === key) nightMin += i.durationMin;
  }
  return {
    pees: count('pee'),
    poops: count('poop'),
    accidents: count('accident'),
    meals: count('ate'),
    napMin,
    nightMin,
    trainingMin: today
      .filter((e) => e.type === 'training')
      .reduce((s, e) => s + (e.durationMin ?? 0), 0),
  };
}

/** Accidents per local day for the last `days` days, oldest first. */
export function accidentsPerDay(
  events: PuppyEvent[],
  now: Date,
  days = 14,
): { day: Date; count: number }[] {
  const start = addDays(startOfDay(now), -(days - 1));
  const out = Array.from({ length: days }, (_, i) => ({ day: addDays(start, i), count: 0 }));
  const index = new Map(out.map((o, i) => [dateKey(o.day), i]));
  for (const e of live(events)) {
    if (e.type !== 'accident') continue;
    const i = index.get(dateKey(e.occurredAt));
    if (i !== undefined) (out[i] as { count: number }).count++;
  }
  return out;
}

/**
 * Median minutes from each trigger to the next matching potty, ignoring gaps longer than
 * `maxMin` (the potty probably went unlogged).
 */
export function medianInterval(
  events: PuppyEvent[],
  isTrigger: (e: PuppyEvent) => boolean,
  isResult: (e: PuppyEvent) => boolean,
  maxMin = 180,
): number | null {
  const sorted = live(events);
  const gaps: number[] = [];
  sorted.forEach((e, i) => {
    if (!isTrigger(e)) return;
    const next = sorted.slice(i + 1).find(isResult);
    if (!next) return;
    const gap = minutesBetween(e.occurredAt, next.occurredAt);
    if (gap <= maxMin) gaps.push(gap);
  });
  return median(gaps);
}

export const isWake = (e: PuppyEvent) => e.type === 'nap_end' || e.type === 'sleep_end';
export const isPeeLike = (e: PuppyEvent) =>
  e.type === 'pee' || (e.type === 'accident' && e.kind === 'pee');
export const isPoopLike = (e: PuppyEvent) =>
  e.type === 'poop' || (e.type === 'accident' && e.kind === 'poop');

/** Total sleep (naps + nights) per local day, oldest first, attributed like daySummary. */
export function sleepPerDay(
  events: PuppyEvent[],
  now: Date,
  days = 14,
): { day: Date; minutes: number }[] {
  const start = addDays(startOfDay(now), -(days - 1));
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(start, i);
    const s = daySummary(events, day);
    return { day, minutes: s.napMin + s.nightMin };
  });
}

/**
 * Longest stretch without an accident, from home-coming (or the first event) to now.
 * Returns minutes and whether it's the current, ongoing stretch.
 */
export function longestDryStretch(
  events: PuppyEvent[],
  now: Date,
  since: Date,
): { minutes: number; ongoing: boolean } {
  const accidents = live(events).filter((e) => e.type === 'accident');
  let prev = since;
  let best = 0;
  for (const a of accidents) {
    best = Math.max(best, minutesBetween(prev, a.occurredAt));
    prev = a.occurredAt;
  }
  const current = minutesBetween(prev, now);
  return current >= best ? { minutes: current, ongoing: true } : { minutes: best, ongoing: false };
}

/**
 * The duplicate guard: the same type logged by someone else within the window.
 */
export function recentDuplicate(
  events: PuppyEvent[],
  type: EventType,
  uid: string,
  now: Date,
): PuppyEvent | null {
  const cutoff = now.getTime() - DUPLICATE_WINDOW_MIN * MINUTE;
  const hits = events.filter(
    (e) =>
      !e.deleted &&
      e.type === type &&
      e.loggedBy !== uid &&
      e.occurredAt.getTime() >= cutoff &&
      e.occurredAt.getTime() <= now.getTime() + MINUTE,
  );
  return hits.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0] ?? null;
}

/** Time since the most recent event matching the predicate, in minutes. */
export function minutesSince(
  events: PuppyEvent[],
  pred: (e: PuppyEvent) => boolean,
  now: Date,
): number | null {
  let latest = -Infinity;
  for (const e of events) {
    if (!e.deleted && pred(e) && e.occurredAt <= now) {
      latest = Math.max(latest, e.occurredAt.getTime());
    }
  }
  return latest === -Infinity ? null : (now.getTime() - latest) / MINUTE;
}
