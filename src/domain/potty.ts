import { holdingLimitHours } from './age';
import { HOUR, MINUTE, SUGGESTIONS_STALE_HOURS, builtInRules } from './constants';
import type { MealChip } from './meals';
import { currentState, lastWake } from './sleep';
import { formatAgo, formatDuration, formatTime } from './time';
import type { PuppyEvent, SuggestionRules, Suggestions } from './types';

export interface PottyPrediction {
  dueAt: Date;
  reason: string;
  overdue: boolean;
  source: 'ai' | 'built_in';
}

export function suggestionsAgeHours(s: Pick<Suggestions, 'generatedAt'>, now: Date): number {
  return (now.getTime() - new Date(s.generatedAt).getTime()) / HOUR;
}

export function isFresh(s: Suggestions | null, now: Date): s is Suggestions {
  return !!s && suggestionsAgeHours(s, now) <= SUGGESTIONS_STALE_HOURS;
}

/** AI rules when fresh suggestions exist, else the built-in fallback. */
export function activeRules(
  suggestions: Suggestions | null,
  ageDays: number,
  now: Date,
): { rules: SuggestionRules; source: 'ai' | 'built_in' } {
  if (isFresh(suggestions, now)) return { rules: suggestions.rules, source: 'ai' };
  return { rules: builtInRules(ageDays), source: 'built_in' };
}

function latest(events: PuppyEvent[], pred: (e: PuppyEvent) => boolean, now: Date): Date | null {
  let best: Date | null = null;
  for (const e of events) {
    if (e.deleted || e.occurredAt > now || !pred(e)) continue;
    if (!best || e.occurredAt > best) best = e.occurredAt;
  }
  return best;
}

const isPotty = (e: PuppyEvent) => e.type === 'pee' || e.type === 'poop' || e.type === 'accident';

interface Candidate {
  at: Date;
  reason: string;
}

/**
 * Suggested next potty time: the earliest of every trigger that hasn't been "used up" by a
 * potty since it happened — waking, a meal, a big drink, the awake gap, the holding limit,
 * and the next scheduled meal. While he sleeps only the holding limit applies.
 */
export function nextPotty(input: {
  events: PuppyEvent[];
  now: Date;
  ageDays: number;
  rules: SuggestionRules;
  source: 'ai' | 'built_in';
  upcomingMeals?: MealChip[];
}): PottyPrediction {
  const { events, now, ageDays, rules, source } = input;
  const lastPotty = latest(events, isPotty, now);
  const holdMin = holdingLimitHours(ageDays) * 60;
  const state = currentState(events, now);
  const after = (d: Date | null) => !!d && (!lastPotty || d > lastPotty);
  const plus = (d: Date, min: number) => new Date(d.getTime() + min * MINUTE);
  const candidates: Candidate[] = [];

  if (state.state !== 'awake' && !state.stale) {
    candidates.push({
      at: plus(lastPotty ?? state.since, holdMin),
      reason: `Holding limit ~${formatDuration(holdMin)}; right after he wakes`,
    });
  } else {
    const wake = lastWake(events, now);
    if (after(wake) && wake) {
      candidates.push({
        at: plus(wake, rules.afterWakeMin),
        reason: `Woke ${formatAgo(wake, now)}`,
      });
    }
    const ate = latest(events, (e) => e.type === 'ate', now);
    if (after(ate) && ate) {
      candidates.push({ at: plus(ate, rules.afterMealMin), reason: `Ate ${formatAgo(ate, now)}` });
    }
    const drank = latest(events, (e) => e.type === 'drank_a_lot', now);
    if (after(drank) && drank) {
      candidates.push({
        at: plus(drank, rules.afterDrinkMin),
        reason: `Big drink ${formatAgo(drank, now)}`,
      });
    }
    if (lastPotty) {
      // The awake-gap clock pauses while he sleeps: it restarts at the later of the last
      // potty and waking up.
      const gapFrom = wake && wake > lastPotty ? wake : lastPotty;
      candidates.push({
        at: plus(gapFrom, rules.maxAwakeGapMin),
        reason:
          gapFrom === lastPotty
            ? `Last potty ${formatAgo(lastPotty, now)}`
            : `Awake ${formatAgo(gapFrom, now).replace(' ago', '')}`,
      });
      candidates.push({
        at: plus(lastPotty, holdMin),
        reason: `Holding limit ~${formatDuration(holdMin)}`,
      });
    }
    const nextMeal = input.upcomingMeals?.[0];
    if (nextMeal) {
      candidates.push({
        at: plus(nextMeal.scheduledAt, rules.afterMealMin),
        reason: `${nextMeal.slot.label} at ${formatTime(nextMeal.scheduledAt)}`,
      });
    }
  }

  if (candidates.length === 0) {
    return { dueAt: now, reason: 'No potty logged yet', overdue: false, source };
  }
  const best = candidates.reduce((a, b) => (b.at < a.at ? b : a));
  return { dueAt: best.at, reason: best.reason, overdue: best.at < now, source };
}
