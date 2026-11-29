import { Timestamp, type DocumentData, type DocumentSnapshot } from 'firebase/firestore';
import { DEFAULT_FEEDING_SCHEDULE } from '../domain/constants';
import type { Milestone, Profile, PuppyEvent, Suggestions } from '../domain/types';

function toDate(v: unknown): Date | null {
  if (v instanceof Timestamp) return v.toDate();
  if (v instanceof Date) return v;
  return null;
}

export function eventFromDoc(snap: DocumentSnapshot<DocumentData>): PuppyEvent | null {
  const d = snap.data({ serverTimestamps: 'estimate' });
  if (!d) return null;
  const occurredAt = toDate(d.occurredAt);
  if (!occurredAt) return null;
  return {
    ...(d as Partial<PuppyEvent>),
    id: snap.id,
    type: d.type,
    occurredAt,
    createdAt: toDate(d.createdAt),
    updatedAt: toDate(d.updatedAt),
    loggedBy: d.loggedBy ?? '',
    deleted: d.deleted === true,
    scheduledFor: 'scheduledFor' in d ? toDate(d.scheduledFor) : undefined,
  };
}

/** Firestore fields for an event: Dates become Timestamps, undefined keys are dropped. */
export function eventToFields(e: Partial<PuppyEvent>): DocumentData {
  const out: DocumentData = {};
  for (const [k, v] of Object.entries(e)) {
    if (v === undefined || k === 'id' || k === 'createdAt' || k === 'updatedAt') continue;
    out[k] = v instanceof Date ? Timestamp.fromDate(v) : v;
  }
  return out;
}

export function profileFromDoc(d: DocumentData | undefined): Profile | null {
  if (!d) return null;
  return {
    dogName: d.dogName ?? 'Navy',
    birthDate: d.birthDate ?? '2026-09-30',
    homeDate: d.homeDate ?? '2026-11-29',
    members: d.members ?? {},
    weightUnit: d.weightUnit === 'kg' ? 'kg' : 'lb',
    feedingSchedule: d.feedingSchedule ?? DEFAULT_FEEDING_SCHEDULE,
    feedingScheduleHistory: d.feedingScheduleHistory ?? [],
    currentPhase: [1, 2, 3, 4].includes(d.currentPhase) ? d.currentPhase : 1,
  };
}

export function milestoneFromDoc(snap: DocumentSnapshot<DocumentData>): Milestone | null {
  const d = snap.data({ serverTimestamps: 'estimate' });
  if (!d) return null;
  return {
    id: snap.id,
    kind: d.kind ?? 'milestone',
    title: d.title ?? snap.id,
    phase: d.phase ?? 1,
    order: d.order ?? 0,
    targetLabel: d.targetLabel ?? null,
    targetMinDays: d.targetMinDays ?? null,
    targetMaxDays: d.targetMaxDays ?? null,
    status: d.status ?? 'not_started',
    achievedAt: toDate(d.achievedAt),
    notes: d.notes ?? '',
    updatedBy: d.updatedBy ?? null,
    ...(Array.isArray(d.commandIds) ? { commandIds: d.commandIds } : {}),
  };
}

export function suggestionsFromDoc(d: DocumentData | undefined): Suggestions | null {
  if (!d || typeof d.generatedAt !== 'string' || !d.rules) return null;
  return {
    pottySchedule: [],
    napWindows: [],
    trainingFocus: [],
    milestoneNotes: [],
    watchouts: [],
    summary: '',
    generatedBy: 'claude',
    basedOnDataThrough: d.generatedAt,
    ...d,
  } as unknown as Suggestions;
}
