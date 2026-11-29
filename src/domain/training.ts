import {
  LADDER_REQUIRED,
  LADDER_WINDOW,
  READY_MIN_LOCATIONS,
  READY_RECENT_SESSIONS,
  READY_SUCCESS_RATE,
  SOCIALIZATION_DEADLINE_DAYS,
  SOCIALIZATION_GOAL,
} from './constants';
import type { CommandResult, Milestone, PuppyEvent, TrainingLocation } from './types';
import { TRAINING_LOCATIONS } from './types';

interface Session {
  event: PuppyEvent;
  result: CommandResult;
  location: TrainingLocation;
}

function sessionsFor(events: PuppyEvent[], commandId: string): Session[] {
  const out: Session[] = [];
  for (const e of events) {
    if (e.type !== 'training' || e.deleted) continue;
    const result = e.commands?.find((c) => c.commandId === commandId);
    if (!result) continue;
    const location = (TRAINING_LOCATIONS as readonly string[]).includes(e.location ?? '')
      ? (e.location as TrainingLocation)
      : 'home';
    out.push({ event: e, result, location });
  }
  // Newest first.
  return out.sort((a, b) => b.event.occurredAt.getTime() - a.event.occurredAt.getTime());
}

function rate(sessions: Session[]): number | null {
  const attempts = sessions.reduce((s, x) => s + x.result.attempts, 0);
  if (attempts === 0) return null;
  return sessions.reduce((s, x) => s + x.result.successes, 0) / attempts;
}

export type Trend = 'up' | 'down' | 'flat' | null;

export interface CommandStats {
  commandId: string;
  sessions: number;
  recentRate: number | null;
  lastPracticed: Date | null;
  /** Locations with at least READY_RECENT_SESSIONS sessions at or above the success rate. */
  masteredLocations: TrainingLocation[];
  trend: Trend;
  readyToMarkDone: boolean;
}

export function commandStats(events: PuppyEvent[], commandId: string): CommandStats {
  const sessions = sessionsFor(events, commandId);
  const recent = sessions.slice(0, READY_RECENT_SESSIONS);
  const previous = sessions.slice(READY_RECENT_SESSIONS, READY_RECENT_SESSIONS * 2);
  const recentRate = rate(recent);
  const previousRate = rate(previous);
  let trend: Trend = null;
  if (recentRate !== null && previousRate !== null) {
    const delta = recentRate - previousRate;
    trend = delta > 0.1 ? 'up' : delta < -0.1 ? 'down' : 'flat';
  }
  const masteredLocations = TRAINING_LOCATIONS.filter((loc) => {
    const atLoc = sessions.filter((s) => s.location === loc).slice(0, READY_RECENT_SESSIONS);
    const r = rate(atLoc);
    return atLoc.length >= READY_RECENT_SESSIONS && r !== null && r >= READY_SUCCESS_RATE;
  });
  return {
    commandId,
    sessions: sessions.length,
    recentRate,
    lastPracticed: sessions[0]?.event.occurredAt ?? null,
    masteredLocations,
    trend,
    readyToMarkDone: masteredLocations.length >= READY_MIN_LOCATIONS,
  };
}

/** Hint only: every linked command is ready and the milestone isn't marked done yet. */
export function milestoneReadyHint(m: Milestone, events: PuppyEvent[]): boolean {
  if (m.status === 'done' || !m.commandIds?.length || m.kind !== 'milestone') return false;
  return m.commandIds.every((id) => commandStats(events, id).readyToMarkDone);
}

export interface LadderProgress {
  rung: number;
  /** First-call successes among the most recent calls at this rung (up to the window). */
  firstCall: number;
  calls: number;
  readyToMoveUp: boolean;
  /** The most recent session at this rung had a miss: the rule says go back a rung. */
  lastSessionMissed: boolean;
}

/** Current rung is the lowest rung not marked done. */
export function currentRung(milestones: Milestone[]): number {
  const rungs = milestones.filter((m) => m.kind === 'rung').sort((a, b) => a.order - b.order);
  const idx = rungs.findIndex((r) => r.status !== 'done');
  return idx === -1 ? rungs.length : idx + 1;
}

export function ladderProgress(events: PuppyEvent[], rung: number): LadderProgress {
  const sessions = sessionsFor(events, 'recall').filter((s) => s.event.ladderRung === rung);
  let calls = 0;
  let firstCall = 0;
  for (const s of sessions) {
    if (calls >= LADDER_WINDOW) break;
    const take = Math.min(s.result.attempts, LADDER_WINDOW - calls);
    const fc = Math.min(s.result.firstCallSuccesses ?? 0, s.result.attempts);
    // Scale a partly-counted session's successes proportionally.
    firstCall += s.result.attempts ? Math.round((fc * take) / s.result.attempts) : 0;
    calls += take;
  }
  const last = sessions[0];
  return {
    rung,
    firstCall,
    calls,
    readyToMoveUp: calls >= LADDER_WINDOW && firstCall >= LADDER_REQUIRED,
    lastSessionMissed: !!last && (last.result.firstCallSuccesses ?? 0) < last.result.attempts,
  };
}

export interface SocializationProgress {
  count: number;
  goal: number;
  deadlineAgeDays: number;
  daysLeft: number;
}

export function socializationProgress(
  events: PuppyEvent[],
  ageDays: number,
): SocializationProgress {
  const count = events.filter((e) => e.type === 'socialization' && !e.deleted).length;
  return {
    count,
    goal: SOCIALIZATION_GOAL,
    deadlineAgeDays: SOCIALIZATION_DEADLINE_DAYS,
    daysLeft: Math.max(0, SOCIALIZATION_DEADLINE_DAYS - ageDays),
  };
}
