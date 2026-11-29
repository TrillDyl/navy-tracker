import { matchMeal } from '../domain/meals';
import { recentDuplicate } from '../domain/insights';
import { formatAgo } from '../domain/time';
import type { EventType, FeedingSlot, PuppyEvent } from '../domain/types';
import { logEvent, softDelete, restore, type NewEvent } from './actions';
import { dogState, todaysSchedule } from './derived';
import { memberId } from './session';
import { displayName, events } from './store';
import { openSheet, showToast } from './ui';

export const EVENT_LABEL: Record<EventType, string> = {
  ate: 'Ate',
  pee: 'Pee',
  poop: 'Poop',
  accident: 'Accident',
  drank_a_lot: 'Drank a lot',
  nap_start: 'Nap',
  nap_end: 'Woke from nap',
  sleep_start: 'Bedtime',
  sleep_end: 'Woke up for the day',
  training: 'Training',
  socialization: 'Socialization',
  weight: 'Weight',
};

/** Undo + Edit toast after a log. */
export function confirmLogged(id: string, label: string) {
  showToast({
    message: `${label} logged`,
    onUndo: () => {
      softDelete(id);
      showToast({ message: `${label} removed`, onUndo: () => restore(id) }, 4000);
    },
    onEdit: () => openSheet({ kind: 'edit', eventId: id }),
  });
}

/** Run `proceed` now, or after confirming when the other person just logged the same thing. */
function guarded(type: EventType, proceed: () => void) {
  const me = memberId.value ?? '';
  const dup = recentDuplicate(events.value, type, me, new Date());
  if (dup) openSheet({ kind: 'duplicate', type, existing: dup, proceed });
  else proceed();
}

export function duplicateMessage(existing: PuppyEvent): string {
  return `Already logged by ${displayName(existing.loggedBy)} ${formatAgo(existing.occurredAt, new Date())}. Log anyway?`;
}

/** One-tap log of a simple event. */
export function quickLog(type: EventType, extra: Omit<NewEvent, 'type'> = {}) {
  guarded(type, () => {
    const id = logEvent({ type, ...extra });
    confirmLogged(id, EVENT_LABEL[type]);
  });
}

/** "Ate" button: pre-fill the closest scheduled meal, else a snack. */
export function logMealNow() {
  const at = new Date();
  const m = matchMeal(at, todaysSchedule.value);
  quickLog('ate', { occurredAt: at, meal: m.meal, scheduledFor: m.scheduledFor });
}

/** Meal chip: log that specific scheduled meal now. */
export function logScheduledMeal(slot: FeedingSlot, scheduledAt: Date, index: number) {
  const meal = matchMeal(scheduledAt, todaysSchedule.value).meal;
  guarded('ate', () => {
    const id = logEvent({ type: 'ate', meal, scheduledFor: scheduledAt });
    confirmLogged(id, slot.label || `Meal ${index + 1}`);
  });
}

/**
 * Nap / Woke from nap, and Bedtime / Woke up. Switching between them ends the open one
 * first, so a forgotten "woke" never leaves two sleeps open. A stale open nap or night asks
 * when he actually woke.
 */
export function toggleSleep(kind: 'nap' | 'sleep') {
  const s = dogState.value;
  const startType = kind === 'nap' ? 'nap_start' : 'sleep_start';
  const endType = kind === 'nap' ? 'nap_end' : 'sleep_end';
  const sameOpen =
    (kind === 'nap' && s.state === 'napping') || (kind === 'sleep' && s.state === 'sleeping');

  if (s.state !== 'awake' && sameOpen) {
    if (s.stale) {
      openSheet({ kind: 'stale_sleep', startEvent: s.startEvent });
      return;
    }
    const id = logEvent({ type: endType, startEventId: s.startEvent.id });
    confirmLogged(id, EVENT_LABEL[endType]);
    return;
  }

  guarded(startType, () => {
    const at = new Date();
    if (s.state !== 'awake') {
      // Ending the other kind of sleep at the same moment.
      logEvent({
        type: s.state === 'napping' ? 'nap_end' : 'sleep_end',
        startEventId: s.startEvent.id,
        occurredAt: at,
      });
    }
    const id = logEvent({ type: startType, occurredAt: at });
    confirmLogged(id, EVENT_LABEL[startType]);
  });
}

export function endSleepAt(startEvent: PuppyEvent, at: Date) {
  const type = startEvent.type === 'nap_start' ? 'nap_end' : 'sleep_end';
  const id = logEvent({ type, startEventId: startEvent.id, occurredAt: at });
  confirmLogged(id, EVENT_LABEL[type]);
}

export { guarded };
