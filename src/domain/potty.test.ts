import { describe, expect, it } from 'vitest';
import { builtInRules } from './constants';
import { DEFAULT_FEEDING_SCHEDULE } from './constants';
import { mealChips, upcomingMeals } from './meals';
import { holdingLimitHours } from './age';
import { activeRules, isFresh, nextPotty } from './potty';
import { at, ev } from './test-helpers';
import type { Suggestions } from './types';

const AGE = 62; // ~2 months: holding limit ~3h, awake gap 60 min.
const rules = builtInRules(AGE);

function predict(events: ReturnType<typeof ev>[], now: string, withMeals = false) {
  const n = at(now);
  return nextPotty({
    events,
    now: n,
    ageDays: AGE,
    rules,
    source: 'built_in',
    upcomingMeals: withMeals
      ? upcomingMeals(mealChips(events, DEFAULT_FEEDING_SCHEDULE, n), n)
      : [],
  });
}

describe('nextPotty', () => {
  it('is due right after waking', () => {
    const p = predict(
      [
        ev('pee', '2026-12-01 08:00'),
        ev('nap_start', '2026-12-01 09:00'),
        ev('nap_end', '2026-12-01 10:00'),
      ],
      '2026-12-01 10:02',
    );
    expect(p.dueAt).toEqual(at('2026-12-01 10:05'));
    expect(p.reason).toMatch(/^Woke/);
  });

  it('is due shortly after eating', () => {
    const p = predict(
      [ev('pee', '2026-12-01 11:50'), ev('ate', '2026-12-01 12:00')],
      '2026-12-01 12:12',
    );
    expect(p.dueAt).toEqual(at('2026-12-01 12:15'));
    expect(p.reason).toBe('Ate 12 min ago');
  });

  it('ignores triggers already followed by a potty', () => {
    const p = predict(
      [ev('ate', '2026-12-01 12:00'), ev('poop', '2026-12-01 12:20')],
      '2026-12-01 12:30',
    );
    // Only the awake gap from the last potty remains.
    expect(p.dueAt).toEqual(at('2026-12-01 13:20'));
    expect(p.reason).toMatch(/^Last potty/);
  });

  it('counts an upcoming scheduled meal', () => {
    const p = predict(
      [ev('pee', '2026-12-01 11:00'), ev('ate', '2026-12-01 07:00', { meal: 'breakfast' })],
      '2026-12-01 11:30',
      true,
    );
    // Gap would be 12:00; lunch + 15 is 12:15, so the gap still wins here.
    expect(p.dueAt).toEqual(at('2026-12-01 12:00'));
    const slow = nextPotty({
      events: [ev('pee', '2026-12-01 11:00')],
      now: at('2026-12-01 11:30'),
      ageDays: AGE,
      rules: { ...rules, maxAwakeGapMin: 120 },
      source: 'built_in',
      upcomingMeals: upcomingMeals(
        mealChips([], DEFAULT_FEEDING_SCHEDULE, at('2026-12-01 11:30')),
        at('2026-12-01 11:30'),
      ),
    });
    expect(slow.dueAt).toEqual(at('2026-12-01 12:15'));
    expect(slow.reason).toMatch(/^Lunch at/);
  });

  it('uses the holding limit while asleep', () => {
    const p = predict(
      [ev('pee', '2026-12-01 21:30'), ev('sleep_start', '2026-12-01 21:35')],
      '2026-12-01 23:00',
    );
    const expected = at('2026-12-01 21:30').getTime() + holdingLimitHours(AGE) * 3_600_000;
    expect(p.dueAt.getTime()).toBe(Math.floor(expected));
    expect(p.reason).toMatch(/Holding limit/);
  });

  it('flags overdue', () => {
    const p = predict([ev('pee', '2026-12-01 08:00')], '2026-12-01 09:30');
    expect(p.overdue).toBe(true);
  });

  it('handles a first day with nothing logged', () => {
    const p = predict([], '2026-12-01 08:00');
    expect(p.reason).toBe('No potty logged yet');
  });
});

describe('activeRules', () => {
  const s: Suggestions = {
    generatedAt: '2026-12-01T12:00:00Z',
    generatedBy: 'claude',
    basedOnDataThrough: '2026-12-01T11:00:00Z',
    summary: '',
    pottySchedule: [],
    rules: { afterWakeMin: 3, afterMealMin: 20, afterDrinkMin: 10, maxAwakeGapMin: 75 },
    napWindows: [],
    trainingFocus: [],
    milestoneNotes: [],
    watchouts: [],
  };
  it('uses fresh AI rules', () => {
    const now = new Date('2026-12-02T12:00:00Z');
    expect(isFresh(s, now)).toBe(true);
    expect(activeRules(s, AGE, now)).toEqual({ rules: s.rules, source: 'ai' });
  });
  it('falls back after 36 hours', () => {
    const now = new Date('2026-12-03T00:01:00Z');
    expect(activeRules(s, AGE, now).source).toBe('built_in');
    expect(activeRules(null, AGE, now).rules).toEqual(rules);
  });
});
