import { ageDaysAt, dateAtAge } from './age';
import { calendarDaysBetween, parseDateKey } from './time';
import type { Milestone, MilestoneKind, Phase } from './types';

type AgeSpec = { weeks?: number; months?: number };

export interface MilestoneDef {
  id: string;
  kind: MilestoneKind;
  title: string;
  phase: Phase;
  targetLabel: string | null;
  /** 'home' means the home-coming date. */
  min: AgeSpec | 'home' | null;
  max: AgeSpec | 'home' | null;
  commandIds?: string[];
  initiallyDone?: boolean;
}

/** Section 6 of the training plan, in display order. */
export const MILESTONE_DEFS: MilestoneDef[] = [
  {
    id: 'supplies',
    kind: 'milestone',
    title: 'Supplies bought, vet and class booked',
    phase: 1,
    targetLabel: 'Before pickup',
    min: 'home',
    max: 'home',
    initiallyDone: true,
  },
  {
    id: 'name_marker',
    kind: 'milestone',
    title: 'Responds to name and marker word',
    phase: 1,
    targetLabel: '9 weeks',
    min: { weeks: 9 },
    max: { weeks: 9 },
    commandIds: ['name', 'marker'],
  },
  {
    id: 'sleeps_through',
    kind: 'milestone',
    title: 'Sleeps through the night in the crate',
    phase: 1,
    targetLabel: '10–12 weeks',
    min: { weeks: 10 },
    max: { weeks: 12 },
  },
  {
    id: 'socialization_100',
    kind: 'milestone',
    title: '100 positive socialization experiences',
    phase: 2,
    targetLabel: '16 weeks',
    min: { weeks: 16 },
    max: { weeks: 16 },
  },
  {
    id: 'whistle_charged',
    kind: 'milestone',
    title: 'Whistle recall charged',
    phase: 2,
    targetLabel: '5 months',
    min: { months: 5 },
    max: { months: 5 },
    commandIds: ['whistle_recall'],
  },
  {
    id: 'house_trained',
    kind: 'milestone',
    title: 'Reliably house-trained',
    phase: 2,
    targetLabel: '4–6 months',
    min: { months: 4 },
    max: { months: 6 },
  },
  {
    id: 'core_cues',
    kind: 'milestone',
    title: 'Sit, down, wait, leave it, drop, place',
    phase: 2,
    targetLabel: '6 months',
    min: { months: 6 },
    max: { months: 6 },
    commandIds: ['sit', 'down', 'wait', 'leave_it', 'drop', 'place'],
  },
  {
    id: 'llw_quiet',
    kind: 'milestone',
    title: 'Loose-leash walking on a quiet street',
    phase: 2,
    targetLabel: '6 months',
    min: { months: 6 },
    max: { months: 6 },
    commandIds: ['lets_go'],
  },
  {
    id: 'recall_long_line',
    kind: 'milestone',
    title: 'Recall on long line around mild distractions',
    phase: 3,
    targetLabel: '6–8 months',
    min: { months: 6 },
    max: { months: 8 },
    commandIds: ['recall'],
  },
  {
    id: 'down_30ft_stay',
    kind: 'milestone',
    title: 'Down at 30 ft, stay while others pass',
    phase: 3,
    targetLabel: '10–12 months',
    min: { months: 10 },
    max: { months: 12 },
    commandIds: ['down', 'stay'],
  },
  {
    id: 'cgc',
    kind: 'milestone',
    title: 'AKC Canine Good Citizen passed',
    phase: 4,
    targetLabel: '12–14 months',
    min: { months: 12 },
    max: { months: 14 },
  },
  {
    id: 'offleash_ready',
    kind: 'milestone',
    title: 'Off-leash readiness checklist complete',
    phase: 4,
    targetLabel: '18–24 months',
    min: { months: 18 },
    max: { months: 24 },
  },
  ...[
    'Fenced area, no distractions',
    'Fenced area with distractions',
    '30–50 ft long line dragging in an open area',
    '10 ft drag line in an open, quiet area',
    'Fully off leash, open and quiet, at quiet times',
    'Trails, beaches and fields where legal',
  ].map((title, i): MilestoneDef => ({
    id: `rung_${i + 1}`,
    kind: 'rung',
    title,
    phase: 4,
    targetLabel: null,
    min: null,
    max: null,
    commandIds: ['recall'],
  })),
  ...[
    'Comes on first call 9 of 10 times in that kind of place',
    'Comes away from another dog playing',
    'Comes away from food on the ground and from a squirrel or bird',
    'Emergency whistle works every time on the long line',
    'Drops into a down at 30 ft',
    'Holds a stay while people and dogs pass',
    'Checks in on his own every minute or two',
    'Microchip registered with current details; ID tag with phone number',
    'Local leash laws checked',
  ].map((title, i): MilestoneDef => ({
    id: `ready_${i + 1}`,
    kind: 'checklist',
    title,
    phase: 4,
    targetLabel: null,
    min: null,
    max: null,
  })),
];

function resolveDays(
  spec: AgeSpec | 'home' | null,
  birthDate: string,
  homeDate: string,
): number | null {
  if (spec === null) return null;
  if (spec === 'home') return calendarDaysBetween(parseDateKey(birthDate), parseDateKey(homeDate));
  return ageDaysAt(birthDate, spec);
}

/** Firestore seed documents for every milestone, rung and checklist item. */
export function buildMilestoneSeed(birthDate: string, homeDate: string): Milestone[] {
  return MILESTONE_DEFS.map((d, order) => ({
    id: d.id,
    kind: d.kind,
    title: d.title,
    phase: d.phase,
    order,
    targetLabel: d.targetLabel,
    targetMinDays: resolveDays(d.min, birthDate, homeDate),
    targetMaxDays: resolveDays(d.max, birthDate, homeDate),
    status: d.initiallyDone ? 'done' : 'not_started',
    achievedAt: d.initiallyDone ? parseDateKey(homeDate) : null,
    notes: '',
    updatedBy: null,
    ...(d.commandIds ? { commandIds: d.commandIds } : {}),
  }));
}

export type OnTrack = 'upcoming' | 'in_window' | 'behind' | 'done';

export const ON_TRACK_LABEL: Record<OnTrack, string> = {
  upcoming: 'Upcoming',
  in_window: 'In window',
  behind: 'Behind',
  done: 'Done',
};

/**
 * Upcoming before the window opens, In window inside it (inclusive), Behind once it has
 * passed. A single-point target ("9 weeks") is in window for that whole week.
 */
export function onTrackStatus(m: Milestone, ageDays: number): OnTrack | null {
  if (m.status === 'done') return 'done';
  if (m.targetMinDays === null || m.targetMaxDays === null) return null;
  const max = m.targetMaxDays === m.targetMinDays ? m.targetMaxDays + 6 : m.targetMaxDays;
  if (ageDays < m.targetMinDays) return 'upcoming';
  if (ageDays <= max) return 'in_window';
  return 'behind';
}

export function onTrackSummary(
  milestones: Milestone[],
  ageDays: number,
): { onTrack: number; total: number } {
  const ms = milestones.filter((m) => m.kind === 'milestone');
  const onTrack = ms.filter((m) => onTrackStatus(m, ageDays) !== 'behind').length;
  return { onTrack, total: ms.length };
}

export function targetDates(m: Milestone, birthDate: string): { from: Date; to: Date } | null {
  if (m.targetMinDays === null || m.targetMaxDays === null) return null;
  return { from: dateAtAge(birthDate, m.targetMinDays), to: dateAtAge(birthDate, m.targetMaxDays) };
}
