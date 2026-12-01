import { computed } from '@preact/signals';
import { ageInDays, formatAge } from '../domain/age';
import { mealChips, scheduleForDay, upcomingMeals } from '../domain/meals';
import { PHASES } from '../domain/phase';
import { activeRules, nextPotty } from '../domain/potty';
import { napAdvice, sleepLast24h } from '../domain/rest';
import { currentState } from '../domain/sleep';
import { events, now, profile, suggestions } from './store';

export const ageDays = computed(() =>
  profile.value ? ageInDays(profile.value.birthDate, now.value) : 0,
);
export const ageLabel = computed(() =>
  profile.value ? formatAge(profile.value.birthDate, now.value) : '',
);
export const phase = computed(() => PHASES[profile.value?.currentPhase ?? 1]);

export const dogState = computed(() => currentState(events.value, now.value));

export const todaysSchedule = computed(() =>
  profile.value ? scheduleForDay(profile.value, now.value) : [],
);
export const todaysMeals = computed(() => mealChips(events.value, todaysSchedule.value, now.value));

export const rulesInUse = computed(() => activeRules(suggestions.value, ageDays.value, now.value));

export const pottyPrediction = computed(() =>
  nextPotty({
    events: events.value,
    now: now.value,
    ageDays: ageDays.value,
    rules: rulesInUse.value.rules,
    source: rulesInUse.value.source,
    upcomingMeals: upcomingMeals(todaysMeals.value, now.value),
  }),
);

export const napTiming = computed(() => napAdvice(events.value, now.value, ageDays.value));
export const sleepToday = computed(() => sleepLast24h(events.value, now.value));
