import { describe, expect, it } from 'vitest';
import { currentState, pairSleep } from './sleep';
import { at, ev } from './test-helpers';

describe('pairSleep', () => {
  it('pairs naps and nights by order', () => {
    const events = [
      ev('sleep_start', '2026-11-30 21:30'),
      ev('sleep_end', '2026-12-01 06:00'),
      ev('nap_start', '2026-12-01 09:00'),
      ev('nap_end', '2026-12-01 10:15'),
    ];
    const pairs = pairSleep(events);
    expect(pairs.map((p) => [p.kind, p.durationMin])).toEqual([
      ['sleep', 510],
      ['nap', 75],
    ]);
  });

  it('prefers startEventId over order', () => {
    const a = ev('nap_start', '2026-12-01 09:00', { id: 'a' });
    const b = ev('nap_start', '2026-12-01 09:30', { id: 'b' });
    const end = ev('nap_end', '2026-12-01 10:00', { startEventId: 'a' });
    const pairs = pairSleep([a, b, end]);
    const closed = pairs.find((p) => p.end);
    expect(closed?.start?.id).toBe('a');
    expect(closed?.durationMin).toBe(60);
    expect(pairs.find((p) => p.start?.id === 'b')?.end).toBeNull();
  });

  it('keeps a nap that was never ended and an end with no start', () => {
    const pairs = pairSleep([
      ev('nap_start', '2026-12-01 09:00'),
      ev('nap_start', '2026-12-01 13:00'),
      ev('nap_end', '2026-12-01 14:00'),
      ev('sleep_end', '2026-12-02 06:00'),
    ]);
    expect(pairs).toHaveLength(3);
    expect(pairs[0]?.end).toBeNull();
    expect(pairs[1]?.durationMin).toBe(60);
    expect(pairs[2]?.start).toBeNull();
  });
});

describe('currentState', () => {
  it('reports napping with its start', () => {
    const s = currentState([ev('nap_start', '2026-12-01 09:00')], at('2026-12-01 09:42'));
    expect(s.state).toBe('napping');
    expect(s.state !== 'awake' && s.stale).toBe(false);
  });

  it('flags a nap as stale after activity or too long', () => {
    const events = [ev('nap_start', '2026-12-01 09:00'), ev('ate', '2026-12-01 10:00')];
    const s = currentState(events, at('2026-12-01 10:05'));
    expect(s.state !== 'awake' && s.stale).toBe(true);
    const long = currentState([ev('nap_start', '2026-12-01 09:00')], at('2026-12-01 14:00'));
    expect(long.state !== 'awake' && long.stale).toBe(true);
  });

  it('is awake since the last wake', () => {
    const s = currentState(
      [ev('nap_start', '2026-12-01 09:00'), ev('nap_end', '2026-12-01 10:00')],
      at('2026-12-01 11:10'),
    );
    expect(s).toEqual({ state: 'awake', since: at('2026-12-01 10:00') });
  });
});
