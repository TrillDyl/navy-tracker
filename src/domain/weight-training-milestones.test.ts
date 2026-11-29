import { describe, expect, it } from 'vitest';
import {
  recentDuplicate,
  longestDryStretch,
  daySummary,
  medianInterval,
  isWake,
  isPeeLike,
} from './insights';
import { buildMilestoneSeed, onTrackStatus, onTrackSummary } from './milestones';
import { phaseGatesMet } from './phase';
import { at, ev } from './test-helpers';
import { commandStats, currentRung, ladderProgress, milestoneReadyHint } from './training';
import { convertWeight, round1, weightSeries, weightStats } from './weight';

describe('weight', () => {
  it('converts units', () => {
    expect(round1(convertWeight(10, 'kg', 'lb'))).toBe(22);
    expect(round1(convertWeight(22, 'lb', 'kg'))).toBe(10);
  });

  it('computes latest, change and gain per week', () => {
    const events = [
      ev('weight', '2026-11-29 09:00', { value: 14, unit: 'lb' }),
      ev('weight', '2026-12-06 09:00', { value: 16.5, unit: 'lb' }),
      ev('weight', '2026-12-13 09:00', { value: 8.4, unit: 'kg', method: 'vet' }),
    ];
    const series = weightSeries(events, 'lb');
    const s = weightStats(series, at('2026-12-23 09:00'));
    expect(round1(s.latest?.value ?? 0)).toBe(18.5);
    expect(round1(s.changeSinceLast ?? 0)).toBe(2);
    expect(round1(s.gainPerWeek ?? 0)).toBe(2.3);
    expect(s.daysSinceLast).toBe(10);
  });

  it('needs two points for a gain', () => {
    const s = weightStats(
      weightSeries([ev('weight', '2026-11-29 09:00', { value: 14 })], 'lb'),
      at('2026-11-30 09:00'),
    );
    expect(s.gainPerWeek).toBeNull();
    expect(s.changeSinceLast).toBeNull();
  });
});

function session(local: string, location: string, attempts: number, successes: number) {
  return ev('training', local, {
    location,
    durationMin: 5,
    commands: [{ commandId: 'sit', attempts, successes }],
  });
}

describe('training stats', () => {
  it('is ready at 80% over 3 sessions in 2 locations', () => {
    const events = [
      session('2026-12-01 09:00', 'home', 10, 9),
      session('2026-12-02 09:00', 'home', 10, 8),
      session('2026-12-03 09:00', 'home', 10, 9),
      session('2026-12-04 09:00', 'yard', 10, 8),
      session('2026-12-05 09:00', 'yard', 10, 9),
    ];
    expect(commandStats(events, 'sit').readyToMarkDone).toBe(false);
    events.push(session('2026-12-06 09:00', 'yard', 10, 8));
    const stats = commandStats(events, 'sit');
    expect(stats.masteredLocations).toEqual(['home', 'yard']);
    expect(stats.readyToMarkDone).toBe(true);
    expect(stats.recentRate).toBeCloseTo(25 / 30);
    expect(stats.lastPracticed).toEqual(at('2026-12-06 09:00'));
  });

  it('reports the trend against the previous three sessions', () => {
    const events = [
      session('2026-12-01 09:00', 'home', 10, 3),
      session('2026-12-02 09:00', 'home', 10, 4),
      session('2026-12-03 09:00', 'home', 10, 3),
      session('2026-12-04 09:00', 'home', 10, 7),
      session('2026-12-05 09:00', 'home', 10, 8),
      session('2026-12-06 09:00', 'home', 10, 7),
    ];
    expect(commandStats(events, 'sit').trend).toBe('up');
  });

  it('tallies the recall ladder and flags a miss', () => {
    const recall = (local: string, attempts: number, fc: number) =>
      ev('training', local, {
        location: 'yard',
        ladderRung: 1,
        commands: [{ commandId: 'recall', attempts, successes: fc, firstCallSuccesses: fc }],
      });
    const p = ladderProgress(
      [recall('2026-12-01 09:00', 10, 10), recall('2026-12-02 09:00', 10, 9)],
      1,
    );
    expect(p).toMatchObject({
      calls: 20,
      firstCall: 19,
      readyToMoveUp: true,
      lastSessionMissed: true,
    });
  });
});

describe('milestones', () => {
  const seed = buildMilestoneSeed('2026-09-30', '2026-11-29');

  it('seeds every milestone, rung and checklist item', () => {
    expect(seed.filter((m) => m.kind === 'milestone')).toHaveLength(12);
    expect(seed.filter((m) => m.kind === 'rung')).toHaveLength(6);
    expect(seed.filter((m) => m.kind === 'checklist')).toHaveLength(9);
    expect(seed.find((m) => m.id === 'supplies')?.status).toBe('done');
    expect(seed.find((m) => m.id === 'sleeps_through')).toMatchObject({
      targetMinDays: 70,
      targetMaxDays: 84,
    });
  });

  it('computes on-track status from age', () => {
    const m = seed.find((x) => x.id === 'sleeps_through');
    if (!m) throw new Error('missing');
    expect(onTrackStatus(m, 60)).toBe('upcoming');
    expect(onTrackStatus(m, 75)).toBe('in_window');
    expect(onTrackStatus(m, 85)).toBe('behind');
    expect(onTrackStatus({ ...m, status: 'done' }, 85)).toBe('done');
    const point = seed.find((x) => x.id === 'name_marker');
    if (!point) throw new Error('missing');
    expect(onTrackStatus(point, 68)).toBe('in_window');
    expect(onTrackStatus(point, 70)).toBe('behind');
  });

  it('summarises how many are on track', () => {
    expect(onTrackSummary(seed, 75)).toEqual({ onTrack: 11, total: 12 });
  });

  it('gates phases on done milestones', () => {
    expect(phaseGatesMet(1, seed)).toBe(false);
    const done = seed.map((m) => (m.phase === 1 ? { ...m, status: 'done' as const } : m));
    expect(phaseGatesMet(1, done)).toBe(true);
  });

  it('finds the current rung and the ready hint', () => {
    expect(currentRung(seed)).toBe(1);
    const m = seed.find((x) => x.id === 'llw_quiet');
    if (!m) throw new Error('missing');
    expect(milestoneReadyHint(m, [])).toBe(false);
  });
});

describe('insights', () => {
  it('guards against a duplicate from the other member only', () => {
    const events = [ev('pee', '2026-12-01 09:00', { loggedBy: 'emma' })];
    expect(recentDuplicate(events, 'pee', 'dylan', at('2026-12-01 09:01'))?.loggedBy).toBe('emma');
    expect(recentDuplicate(events, 'pee', 'emma', at('2026-12-01 09:01'))).toBeNull();
    expect(recentDuplicate(events, 'pee', 'dylan', at('2026-12-01 09:04'))).toBeNull();
  });

  it('summarises a day', () => {
    const events = [
      ev('sleep_start', '2026-11-30 21:00'),
      ev('sleep_end', '2026-12-01 06:00'),
      ev('pee', '2026-12-01 06:05'),
      ev('nap_start', '2026-12-01 10:00'),
      ev('nap_end', '2026-12-01 11:30'),
      ev('accident', '2026-12-01 12:00', { kind: 'pee' }),
    ];
    expect(daySummary(events, at('2026-12-01 12:00'))).toMatchObject({
      pees: 1,
      accidents: 1,
      napMin: 90,
      nightMin: 540,
    });
    // 06:00 → 06:05 pee and 11:30 → 12:00 accident.
    expect(medianInterval(events, isWake, isPeeLike)).toBe(17.5);
  });

  it('finds the longest dry stretch', () => {
    const events = [ev('accident', '2026-12-01 12:00'), ev('accident', '2026-12-01 14:00')];
    expect(longestDryStretch(events, at('2026-12-01 15:00'), at('2026-11-29 09:00'))).toEqual({
      minutes: 51 * 60,
      ongoing: false,
    });
  });
});
