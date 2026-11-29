import { collection, getDocs, orderBy, query, Timestamp, where } from 'firebase/firestore';
import { useEffect, useState } from 'preact/hooks';
import { DAY } from '../domain/constants';
import { addDays, startOfDay } from '../domain/time';
import type { PuppyEvent } from '../domain/types';
import { db } from '../firebase';
import { eventFromDoc } from './convert';
import { householdPath } from './session';
import { allEvents, LIVE_WINDOW_DAYS } from './store';

/**
 * Events for a window around a local day: from the live store when recent, else a one-off
 * query (older history isn't kept live, to stay well inside the free-tier read quota).
 * Includes the day before so a night that ended this morning can pair with its start.
 */
export function useEventsAround(day: Date): { events: PuppyEvent[]; loading: boolean } {
  const from = addDays(startOfDay(day), -1);
  const to = addDays(startOfDay(day), 1);
  const recent = Date.now() - from.getTime() < (LIVE_WINDOW_DAYS - 1) * DAY;
  const [older, setOlder] = useState<PuppyEvent[] | null>(null);
  const key = from.getTime();

  useEffect(() => {
    if (recent) return;
    let cancelled = false;
    setOlder(null);
    getDocs(
      query(
        collection(db, `${householdPath()}/events`),
        where('occurredAt', '>=', Timestamp.fromDate(from)),
        where('occurredAt', '<', Timestamp.fromDate(to)),
        orderBy('occurredAt'),
      ),
    )
      .then((snap) => {
        if (!cancelled) setOlder(snap.docs.map(eventFromDoc).filter((e): e is PuppyEvent => !!e));
      })
      .catch(() => !cancelled && setOlder([]));
    return () => {
      cancelled = true;
    };
  }, [key, recent]);

  if (recent) {
    return {
      events: allEvents.value.filter((e) => e.occurredAt >= from && e.occurredAt < to),
      loading: false,
    };
  }
  return { events: older ?? [], loading: older === null };
}
