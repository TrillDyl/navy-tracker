import {
  DEFAULT_FEEDING_SCHEDULE,
  MEAL_MATCH_WINDOW_MIN,
  MEAL_MISSED_AFTER_MIN,
} from './constants';
import { atTime, dateKey, minutesBetween } from './time';
import type { FeedingSlot, Meal, Profile, PuppyEvent } from './types';

/** The schedule in force on a local day, from the schedule history. */
export function scheduleForDay(
  profile: Pick<Profile, 'feedingSchedule' | 'feedingScheduleHistory'>,
  day: Date,
): FeedingSlot[] {
  const key = dateKey(day);
  const versions = [...profile.feedingScheduleHistory]
    .filter((v) => v.effectiveDate <= key)
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate));
  const latest = versions[versions.length - 1];
  if (latest) return sortSlots(latest.schedule);
  // Before any recorded history, the earliest known schedule is the best guess.
  const earliest = [...profile.feedingScheduleHistory].sort((a, b) =>
    a.effectiveDate.localeCompare(b.effectiveDate),
  )[0];
  return sortSlots(earliest?.schedule ?? profile.feedingSchedule ?? DEFAULT_FEEDING_SCHEDULE);
}

export function sortSlots(slots: FeedingSlot[]): FeedingSlot[] {
  return [...slots].sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * Map a schedule slot to a meal type: by label when it names one, otherwise by position
 * (first is breakfast, last is dinner, anything between is lunch).
 */
export function mealForSlot(slots: FeedingSlot[], index: number): Meal {
  const label = slots[index]?.label.trim().toLowerCase();
  if (label === 'breakfast' || label === 'lunch' || label === 'dinner') return label;
  if (index === 0) return 'breakfast';
  if (index === slots.length - 1) return 'dinner';
  return 'lunch';
}

export interface MealMatch {
  meal: Meal;
  scheduledFor: Date | null;
}

/** Pre-fill for an "ate" log: the closest scheduled meal within the window, else a snack. */
export function matchMeal(at: Date, slots: FeedingSlot[]): MealMatch {
  let best: { index: number; diff: number; time: Date } | null = null;
  slots.forEach((slot, index) => {
    const time = atTime(at, slot.time);
    const diff = Math.abs(minutesBetween(time, at));
    if (diff <= MEAL_MATCH_WINDOW_MIN && (!best || diff < best.diff)) {
      best = { index, diff, time };
    }
  });
  if (!best) return { meal: 'snack', scheduledFor: null };
  const { index, time } = best;
  return { meal: mealForSlot(slots, index), scheduledFor: time };
}

export type MealChipState = 'fed' | 'next' | 'upcoming' | 'missed';

export interface MealChip {
  slot: FeedingSlot;
  scheduledAt: Date;
  state: MealChipState;
  fedEvent?: PuppyEvent;
}

/**
 * Today's scheduled meals with fed / next / missed state. An "ate" event fills the slot it
 * was matched to (`scheduledFor`), or failing that the nearest open slot within the window.
 */
export function mealChips(events: PuppyEvent[], slots: FeedingSlot[], now: Date): MealChip[] {
  const today = dateKey(now);
  const meals = events
    .filter((e) => e.type === 'ate' && !e.deleted && dateKey(e.occurredAt) === today)
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());

  const chips: MealChip[] = slots.map((slot) => ({
    slot,
    scheduledAt: atTime(now, slot.time),
    state: 'upcoming',
  }));

  const unassigned: PuppyEvent[] = [];
  for (const e of meals) {
    if (e.meal === 'snack') continue;
    const chip = e.scheduledFor
      ? chips.find((c) => !c.fedEvent && c.scheduledAt.getTime() === e.scheduledFor?.getTime())
      : undefined;
    if (chip) chip.fedEvent = e;
    else unassigned.push(e);
  }
  for (const e of unassigned) {
    let best: MealChip | undefined;
    let bestDiff = Infinity;
    for (const c of chips) {
      if (c.fedEvent) continue;
      const diff = Math.abs(minutesBetween(c.scheduledAt, e.occurredAt));
      if (diff <= MEAL_MATCH_WINDOW_MIN && diff < bestDiff) {
        best = c;
        bestDiff = diff;
      }
    }
    if (best) best.fedEvent = e;
  }

  let nextAssigned = false;
  for (const c of chips) {
    if (c.fedEvent) c.state = 'fed';
    else if (minutesBetween(c.scheduledAt, now) > MEAL_MISSED_AFTER_MIN) c.state = 'missed';
    else if (!nextAssigned) {
      c.state = 'next';
      nextAssigned = true;
    }
  }
  return chips;
}

/** Scheduled meals later today that haven't been fed. */
export function upcomingMeals(chips: MealChip[], now: Date): MealChip[] {
  return chips.filter((c) => !c.fedEvent && c.scheduledAt.getTime() > now.getTime());
}
