import { HOUR, STALE_NAP_HOURS, STALE_NIGHT_HOURS } from './constants';
import { minutesBetween } from './time';
import type { PuppyEvent } from './types';

export type SleepKind = 'nap' | 'sleep';

export interface SleepInterval {
  kind: SleepKind;
  start: PuppyEvent | null;
  end: PuppyEvent | null;
  /** Null while open or when one side is missing. */
  durationMin: number | null;
}

const START = { nap_start: 'nap', sleep_start: 'sleep' } as const;
const END = { nap_end: 'nap', sleep_end: 'sleep' } as const;

function byTime(a: PuppyEvent, b: PuppyEvent): number {
  return a.occurredAt.getTime() - b.occurredAt.getTime();
}

/**
 * Pair starts with ends. An end pairs with its `startEventId` when given, else the most
 * recent open start of the same kind. A start superseded by another start before any end
 * becomes an interval with no end; an end with no start becomes one with no start.
 */
export function pairSleep(events: PuppyEvent[]): SleepInterval[] {
  const relevant = events
    .filter((e) => !e.deleted && (e.type in START || e.type in END))
    .sort(byTime);
  const result: SleepInterval[] = [];
  const open: Record<SleepKind, PuppyEvent | null> = { nap: null, sleep: null };
  const byId = new Map(relevant.map((e) => [e.id, e]));
  const used = new Set<string>();

  for (const e of relevant) {
    if (e.type in START) {
      const kind = START[e.type as keyof typeof START];
      const prev = open[kind];
      if (prev && !used.has(prev.id)) {
        result.push({ kind, start: prev, end: null, durationMin: null });
      }
      open[kind] = e;
      continue;
    }
    const kind = END[e.type as keyof typeof END];
    let start: PuppyEvent | null = null;
    const linked = e.startEventId ? byId.get(e.startEventId) : undefined;
    if (linked && !used.has(linked.id) && linked.occurredAt <= e.occurredAt) start = linked;
    else if (open[kind] && !used.has(open[kind].id)) start = open[kind];
    if (start) {
      used.add(start.id);
      if (open[kind]?.id === start.id) open[kind] = null;
    }
    result.push({
      kind,
      start,
      end: e,
      durationMin: start ? minutesBetween(start.occurredAt, e.occurredAt) : null,
    });
  }
  for (const kind of ['nap', 'sleep'] as const) {
    const s = open[kind];
    if (s && !used.has(s.id)) result.push({ kind, start: s, end: null, durationMin: null });
  }
  return result.sort(
    (a, b) =>
      ((a.start ?? a.end) as PuppyEvent).occurredAt.getTime() -
      ((b.start ?? b.end) as PuppyEvent).occurredAt.getTime(),
  );
}

export type DogState =
  | { state: 'napping' | 'sleeping'; since: Date; startEvent: PuppyEvent; stale: boolean }
  | { state: 'awake'; since: Date | null };

const ACTIVITY = new Set(['ate', 'training', 'socialization']);

/**
 * Current state from the most recent sleep event. An open nap or night is flagged stale
 * when it has run implausibly long or he has eaten, trained or socialised since it started.
 */
export function currentState(events: PuppyEvent[], now: Date): DogState {
  const live = events.filter((e) => !e.deleted && e.occurredAt <= now).sort(byTime);
  const lastSleep = [...live].reverse().find((e) => e.type in START || e.type in END);
  if (!lastSleep) return { state: 'awake', since: null };
  if (lastSleep.type in END) return { state: 'awake', since: lastSleep.occurredAt };
  const napping = lastSleep.type === 'nap_start';
  const limit = (napping ? STALE_NAP_HOURS : STALE_NIGHT_HOURS) * HOUR;
  const tooLong = now.getTime() - lastSleep.occurredAt.getTime() > limit;
  const activeSince = live.some((e) => e.occurredAt > lastSleep.occurredAt && ACTIVITY.has(e.type));
  return {
    state: napping ? 'napping' : 'sleeping',
    since: lastSleep.occurredAt,
    startEvent: lastSleep,
    stale: tooLong || activeSince,
  };
}

/** Last time he woke (a nap or night ended), if any. */
export function lastWake(events: PuppyEvent[], now: Date): Date | null {
  const ends = events
    .filter(
      (e) => !e.deleted && (e.type === 'nap_end' || e.type === 'sleep_end') && e.occurredAt <= now,
    )
    .sort(byTime);
  return ends[ends.length - 1]?.occurredAt ?? null;
}
