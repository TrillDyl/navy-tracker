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

/** A nap open longer than this is probably one nobody ended. */
export const STALE_NAP_HOURS = 4;
export const STALE_NIGHT_HOURS = 14;
