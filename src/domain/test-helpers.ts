import type { EventType, PuppyEvent } from './types';

let n = 0;

/** Build an event at a local wall-clock time, e.g. ev('pee', '2026-12-01 07:05'). */
export function ev(type: EventType, local: string, extra: Partial<PuppyEvent> = {}): PuppyEvent {
  return {
    id: extra.id ?? `e${++n}`,
    type,
    occurredAt: at(local),
    createdAt: null,
    updatedAt: null,
    loggedBy: 'dylan',
    deleted: false,
    ...extra,
  };
}

/** Local wall-clock "YYYY-MM-DD HH:mm" to Date. */
export function at(local: string): Date {
  const [d, t = '00:00'] = local.split(' ');
  const [y, m, day] = (d as string).split('-').map(Number);
  const [h, min] = t.split(':').map(Number);
  return new Date(y as number, (m as number) - 1, day, h, min);
}
