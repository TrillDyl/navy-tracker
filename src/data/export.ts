import { collection, getDocs } from 'firebase/firestore';
import type { PuppyEvent } from '../domain/types';
import { db } from '../firebase';
import { eventFromDoc } from './convert';
import { householdPath } from './session';
import { milestones, profile, suggestions } from './store';

/** Every event ever logged (including soft-deleted ones, flagged), oldest first. */
async function allEventsEver(): Promise<PuppyEvent[]> {
  const snap = await getDocs(collection(db, `${householdPath()}/events`));
  return snap.docs
    .map(eventFromDoc)
    .filter((e): e is PuppyEvent => !!e)
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
}

export async function exportJson(): Promise<string> {
  const events = await allEventsEver();
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: profile.value,
      milestones: milestones.value,
      suggestions: suggestions.value,
      events,
    },
    null,
    2,
  );
}

const CSV_COLUMNS = [
  'id',
  'type',
  'occurredAt',
  'loggedBy',
  'deleted',
  'note',
  'meal',
  'scheduledFor',
  'kind',
  'location',
  'value',
  'unit',
  'method',
  'durationMin',
  'commands',
  'ladderRung',
  'category',
] as const;

function cell(v: unknown): string {
  if (v === undefined || v === null) return '';
  const s =
    v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function exportCsv(): Promise<string> {
  const events = await allEventsEver();
  const members = profile.value?.members ?? {};
  const rows = events.map((e) =>
    CSV_COLUMNS.map((c) =>
      cell(c === 'loggedBy' ? (members[e.loggedBy] ?? e.loggedBy) : e[c as keyof PuppyEvent]),
    ).join(','),
  );
  return [CSV_COLUMNS.join(','), ...rows].join('\n');
}

/**
 * Save a CSV. In an installed iOS app a plain download is unreliable, so the share sheet
 * ("Save to Files") comes first, with a download link as the fallback.
 */
export async function shareCsv(csv: string): Promise<'shared' | 'downloaded'> {
  const name = `navy-${new Date().toISOString().slice(0, 10)}.csv`;
  const file = new File([csv], name, { type: 'text/csv' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: name });
    return 'shared';
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
