import type { Milestone, Phase } from './types';

export interface PhaseInfo {
  phase: Phase;
  name: string;
  ageGuide: string;
  focus: string;
}

export const PHASES: Record<Phase, PhaseInfo> = {
  1: {
    phase: 1,
    name: 'Phase 1',
    ageGuide: '8–12 weeks',
    focus: 'Potty, crate, socialization, recall foundations',
  },
  2: {
    phase: 2,
    name: 'Phase 2',
    ageGuide: '3–6 months',
    focus: 'Core cues, long-line recall',
  },
  3: {
    phase: 3,
    name: 'Phase 3',
    ageGuide: '6–12 months',
    focus: 'Proofing with distance, duration and distraction',
  },
  4: {
    phase: 4,
    name: 'Phase 4',
    ageGuide: '12–24 months',
    focus: 'Off-leash ladder',
  },
};

/**
 * Phases advance on skill gates, not birthdays: a phase's gates are met once every
 * milestone in it is done. Returns false when the phase has no milestones.
 */
export function phaseGatesMet(phase: Phase, milestones: Milestone[]): boolean {
  const inPhase = milestones.filter((m) => m.kind === 'milestone' && m.phase === phase);
  return inPhase.length > 0 && inPhase.every((m) => m.status === 'done');
}

export function nextPhase(phase: Phase): Phase | null {
  return phase < 4 ? ((phase + 1) as Phase) : null;
}
