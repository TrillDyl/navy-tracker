import { describe, expect, it } from 'vitest';
import { ageDaysAt, ageInDays, formatAge, holdingLimitHours } from './age';
import { at } from './test-helpers';

const BIRTH = '2026-09-30';

describe('age', () => {
  it('is 8 weeks 4 days on home-coming day', () => {
    expect(ageInDays(BIRTH, at('2026-11-29 09:00'))).toBe(60);
    expect(formatAge(BIRTH, at('2026-11-29 09:00'))).toBe('8 weeks 4 days');
  });

  it('formats whole weeks and single units', () => {
    expect(formatAge(BIRTH, at('2026-12-02 12:00'))).toBe('9 weeks');
    expect(formatAge(BIRTH, at('2026-10-01 12:00'))).toBe('1 day');
    expect(formatAge(BIRTH, at('2026-12-04 23:59'))).toBe('9 weeks 2 days');
  });

  it('switches to months after 16 weeks and years after 12 months', () => {
    expect(formatAge(BIRTH, at('2027-01-30 12:00'))).toBe('4 months');
    expect(formatAge(BIRTH, at('2027-02-10 12:00'))).toBe('4 months 1 week');
    expect(formatAge(BIRTH, at('2027-12-31 12:00'))).toBe('1 year 3 months');
  });

  it('is DST-safe across the November change', () => {
    // US clocks fall back on 2026-11-01.
    expect(ageInDays(BIRTH, at('2026-11-02 00:30'))).toBe(33);
  });

  it('computes the holding limit as months + 1, capped at 8', () => {
    expect(holdingLimitHours(60)).toBeCloseTo(2.97, 1);
    expect(holdingLimitHours(365)).toBe(8);
  });

  it('resolves calendar-month targets from the birth date', () => {
    expect(ageDaysAt(BIRTH, { weeks: 9 })).toBe(63);
    // Sep 30 + 5 months = Feb 28 (clamped), 151 days.
    expect(ageDaysAt(BIRTH, { months: 5 })).toBe(151);
  });
});
