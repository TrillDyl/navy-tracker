import { describe, expect, it } from 'vitest';
import { DEFAULT_FEEDING_SCHEDULE } from './constants';
import { matchMeal, mealChips, scheduleForDay, upcomingMeals } from './meals';
import { at, ev } from './test-helpers';

const slots = DEFAULT_FEEDING_SCHEDULE;

describe('matchMeal', () => {
  it('matches the closest slot within 90 minutes', () => {
    const m = matchMeal(at('2026-12-01 07:20'), slots);
    expect(m.meal).toBe('breakfast');
    expect(m.scheduledFor).toEqual(at('2026-12-01 07:00'));
    expect(matchMeal(at('2026-12-01 13:25'), slots).meal).toBe('lunch');
  });

  it('falls back to a snack outside every window', () => {
    expect(matchMeal(at('2026-12-01 15:00'), slots)).toEqual({ meal: 'snack', scheduledFor: null });
  });

  it('maps a renamed two-meal schedule by position', () => {
    const two = [
      { label: 'Morning', time: '07:30' },
      { label: 'Evening', time: '17:30' },
    ];
    expect(matchMeal(at('2026-12-01 17:00'), two).meal).toBe('dinner');
  });
});

describe('scheduleForDay', () => {
  const profile = {
    feedingSchedule: [{ label: 'Breakfast', time: '07:00' }],
    feedingScheduleHistory: [
      { effectiveDate: '2026-11-29', schedule: slots },
      { effectiveDate: '2027-01-15', schedule: [{ label: 'Breakfast', time: '07:00' }] },
    ],
  };
  it('uses the version in force on that day', () => {
    expect(scheduleForDay(profile, at('2026-12-25 10:00'))).toHaveLength(3);
    expect(scheduleForDay(profile, at('2027-01-15 10:00'))).toHaveLength(1);
  });
  it('uses the earliest version for days before any history', () => {
    expect(scheduleForDay(profile, at('2026-11-01 10:00'))).toHaveLength(3);
  });
});

describe('mealChips', () => {
  it('marks fed, missed and next', () => {
    const events = [
      ev('ate', '2026-12-01 07:10', {
        meal: 'breakfast',
        scheduledFor: at('2026-12-01 07:00'),
        loggedBy: 'emma',
      }),
    ];
    const chips = mealChips(events, slots, at('2026-12-01 13:30'));
    expect(chips.map((c) => c.state)).toEqual(['fed', 'missed', 'next']);
    expect(chips[0]?.fedEvent?.loggedBy).toBe('emma');
  });

  it('assigns a meal without scheduledFor to the nearest open slot', () => {
    const events = [ev('ate', '2026-12-01 12:40', { meal: 'lunch' })];
    const chips = mealChips(events, slots, at('2026-12-01 12:45'));
    expect(chips.map((c) => c.state)).toEqual(['missed', 'fed', 'next']);
  });

  it('ignores snacks, deleted entries and other days', () => {
    const events = [
      ev('ate', '2026-12-01 07:00', { meal: 'snack' }),
      ev('ate', '2026-12-01 07:05', { meal: 'breakfast', deleted: true }),
      ev('ate', '2026-11-30 07:05', { meal: 'breakfast' }),
    ];
    const chips = mealChips(events, slots, at('2026-12-01 07:30'));
    expect(chips.map((c) => c.state)).toEqual(['next', 'upcoming', 'upcoming']);
  });

  it('lists upcoming meals that are still in the future', () => {
    const chips = mealChips([], slots, at('2026-12-01 11:00'));
    expect(upcomingMeals(chips, at('2026-12-01 11:00')).map((c) => c.slot.label)).toEqual([
      'Lunch',
      'Dinner',
    ]);
  });
});
