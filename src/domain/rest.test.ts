import { describe, expect, it } from 'vitest';
import { awakeWindow, napAdvice, sleepLast24h, sleepTarget, usualBedtimeMin } from './rest';
import { at, ev } from './test-helpers';

/** 8 weeks 6 days, Navy's age on 2026-12-01. */
const AGE = 62;

describe('awakeWindow and sleepTarget', () => {
  it('grow with age', () => {
    expect(awakeWindow(AGE)).toEqual({ minMin: 45, maxMin: 60 });
    expect(awakeWindow(11 * 7)).toEqual({ minMin: 60, maxMin: 75 });
    expect(awakeWindow(400)).toEqual({ minMin: 120, maxMin: 180 });
    expect(sleepTarget(AGE)).toEqual({ minHours: 18, maxHours: 20 });
    expect(sleepTarget(20 * 7)).toEqual({ minHours: 16, maxHours: 18 });
  });
});

describe('usualBedtimeMin', () => {
  it('defaults to 22:00 and takes the median of recent bedtimes, past midnight included', () => {
    expect(usualBedtimeMin([], at('2026-12-01 12:00'))).toBe(22 * 60);
    const events = [
      ev('sleep_start', '2026-11-28 21:30'),
      ev('sleep_start', '2026-11-29 22:00'),
      ev('sleep_start', '2026-11-30 00:30'),
    ];
    expect(usualBedtimeMin(events, at('2026-12-01 12:00'))).toBe(22 * 60);
    expect(usualBedtimeMin(events.slice(1), at('2026-12-01 12:00'))).toBe(23 * 60 + 15);
  });
});

describe('napAdvice', () => {
  const woke = (time: string) => [
    ev('sleep_start', '2026-11-30 22:00'),
    ev('sleep_end', '2026-12-01 07:00'),
    ev('nap_start', '2026-12-01 09:00'),
    ev('nap_end', `2026-12-01 ${time}`),
  ];

  it('counts down, then nap soon, then nap now', () => {
    expect(napAdvice(woke('10:00'), at('2026-12-01 10:20'), AGE)).toMatchObject({
      kind: 'ok',
      awakeMin: 20,
      soonAt: at('2026-12-01 10:45'),
      dueAt: at('2026-12-01 11:00'),
    });
    expect(napAdvice(woke('10:00'), at('2026-12-01 10:50'), AGE).kind).toBe('soon');
    expect(napAdvice(woke('10:00'), at('2026-12-01 11:10'), AGE).kind).toBe('due');
  });

  it('points at bedtime in the hour before it, and past it afterwards', () => {
    expect(napAdvice(woke('20:30'), at('2026-12-01 21:10'), AGE)).toMatchObject({
      kind: 'bedtime_soon',
      bedtime: at('2026-12-01 22:00'),
    });
    expect(napAdvice(woke('20:30'), at('2026-12-01 22:30'), AGE).kind).toBe('past_bedtime');
    expect(napAdvice(woke('20:30'), at('2026-12-02 00:30'), AGE).kind).toBe('past_bedtime');
  });

  it('is plain nap timing in the early morning after he gets up', () => {
    const events = [ev('sleep_start', '2026-11-30 22:00'), ev('sleep_end', '2026-12-01 05:30')];
    expect(napAdvice(events, at('2026-12-01 05:40'), AGE).kind).toBe('ok');
  });

  it('rests while asleep, and has no clock before any wake-up or after a long logging gap', () => {
    expect(napAdvice([ev('nap_start', '2026-12-01 09:00')], at('2026-12-01 09:30'), AGE)).toEqual({
      kind: 'resting',
    });
    expect(napAdvice([ev('pee', '2026-12-01 09:00')], at('2026-12-01 09:30'), AGE)).toEqual({
      kind: 'unknown',
    });
    expect(napAdvice([ev('nap_end', '2026-12-01 09:00')], at('2026-12-01 17:30'), AGE)).toEqual({
      kind: 'unknown',
    });
  });
});

describe('sleepLast24h', () => {
  it('adds naps and the night inside the last 24 hours, and an ongoing nap up to now', () => {
    const events = [
      ev('nap_start', '2026-11-30 08:00'),
      ev('nap_end', '2026-11-30 10:00'),
      ev('nap_start', '2026-11-30 13:00'),
      ev('nap_end', '2026-11-30 14:00'),
      ev('sleep_start', '2026-11-30 22:00'),
      ev('sleep_end', '2026-12-01 07:00'),
      ev('nap_start', '2026-12-01 08:30'),
    ];
    // Window 09:00 → 09:00: 1h of the first nap, 1h, 9h night, 30 min ongoing.
    expect(sleepLast24h(events, at('2026-12-01 09:00'))).toEqual({
      totalMin: 11.5 * 60,
      complete: true,
    });
  });

  it('skips a forgotten nap and is incomplete until logging covers a full day', () => {
    const events = [ev('nap_start', '2026-12-01 06:00'), ev('ate', '2026-12-01 07:00')];
    expect(sleepLast24h(events, at('2026-12-01 09:00'))).toEqual({
      totalMin: 0,
      complete: false,
    });
  });
});
