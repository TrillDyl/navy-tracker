import type { FeedingSlot, SuggestionRules } from './types';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export const DEFAULT_FEEDING_SCHEDULE: FeedingSlot[] = [
  { label: 'Breakfast', time: '07:00' },
  { label: 'Lunch', time: '12:00' },
  { label: 'Dinner', time: '18:00' },
];

/** A meal logged within this many minutes of a scheduled slot counts as that meal. */
export const MEAL_MATCH_WINDOW_MIN = 90;
/** A scheduled meal not fed this long after its time shows as missed. */
export const MEAL_MISSED_AFTER_MIN = 60;

/** Holding limit is (age in months + 1) hours, capped here. */
export const HOLDING_LIMIT_CAP_HOURS = 8;

/** Built-in potty rules, used when no fresh AI suggestions exist. */
export function builtInRules(ageDays: number): SuggestionRules {
  return {
    afterWakeMin: 5,
    afterMealMin: 15,
    afterDrinkMin: 15,
    // "Every 1–2 hours while awake": tighter while he's small.
    maxAwakeGapMin: ageDays < 84 ? 60 : ageDays < 112 ? 90 : 120,
  };
}

/** AI suggestions older than this are flagged stale and stop driving "Next potty". */
export const SUGGESTIONS_STALE_HOURS = 36;

/** The other member logging the same type this recently triggers the duplicate guard. */
export const DUPLICATE_WINDOW_MIN = 3;

/** Undo toast lifetime. */
export const UNDO_MS = 6000;

/** "Ready to mark done?" thresholds. */
export const READY_SUCCESS_RATE = 0.8;
export const READY_RECENT_SESSIONS = 3;
export const READY_MIN_LOCATIONS = 2;

/** Recall ladder: move up after this many first-call successes out of this many calls. */
export const LADDER_WINDOW = 20;
export const LADDER_REQUIRED = 19;

export const SOCIALIZATION_GOAL = 100;
export const SOCIALIZATION_DEADLINE_DAYS = 16 * 7;

/** Show "Last weighed N days ago" after this many days. */
export const WEIGH_IN_REMINDER_DAYS = 7;

/**
 * Typical awake window before a puppy needs a nap, by age. Rows apply below `untilWeeks`.
 * Common puppy-raising guidance, not a hard rule.
 */
export const AWAKE_WINDOWS: { untilWeeks: number; minMin: number; maxMin: number }[] = [
  { untilWeeks: 10, minMin: 45, maxMin: 60 },
  { untilWeeks: 13, minMin: 60, maxMin: 75 },
  { untilWeeks: 17, minMin: 75, maxMin: 90 },
  { untilWeeks: 26, minMin: 90, maxMin: 120 },
  { untilWeeks: Infinity, minMin: 120, maxMin: 180 },
];

/** Typical total sleep per 24 hours (naps plus night), by age. */
export const SLEEP_TARGETS: { untilWeeks: number; minHours: number; maxHours: number }[] = [
  { untilWeeks: 13, minHours: 18, maxHours: 20 },
  { untilWeeks: 26, minHours: 16, maxHours: 18 },
  { untilWeeks: 52, minHours: 14, maxHours: 16 },
  { untilWeeks: Infinity, minHours: 12, maxHours: 14 },
];

/** Bedtime used until a few nights are logged, and how many recent nights set the usual one. */
export const DEFAULT_BEDTIME = '22:00';
export const BEDTIME_LOOKBACK_DAYS = 14;
/** Within this long before his usual bedtime, nap timing gives way to bedtime. */
export const BEDTIME_SOON_MIN = 60;
/** For this long after his usual bedtime, being awake shows as past bedtime. */
export const PAST_BEDTIME_HOURS = 4;

/** A nap open longer than this is probably one nobody ended. */
export const STALE_NAP_HOURS = 4;
export const STALE_NIGHT_HOURS = 14;
/** Awake longer than this means naps stopped being logged, so nap timing pauses. */
export const STALE_AWAKE_HOURS = 8;
