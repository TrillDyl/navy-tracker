export const EVENT_TYPES = [
  'ate',
  'pee',
  'poop',
  'accident',
  'drank_a_lot',
  'nap_start',
  'nap_end',
  'sleep_start',
  'sleep_end',
  'training',
  'socialization',
  'weight',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

export const TRAINING_LOCATIONS = ['home', 'yard', 'quiet_outdoors', 'busy_place'] as const;
export type TrainingLocation = (typeof TRAINING_LOCATIONS)[number];

export const SOCIAL_CATEGORIES = [
  'people',
  'dogs',
  'sounds',
  'surfaces',
  'vehicles',
  'places',
  'handling',
  'other',
] as const;
export type SocialCategory = (typeof SOCIAL_CATEGORIES)[number];

export const WEIGHT_METHODS = ['home_scale', 'vet', 'other'] as const;
export type WeightMethod = (typeof WEIGHT_METHODS)[number];
export type WeightUnit = 'lb' | 'kg';

export interface CommandResult {
  commandId: string;
  attempts: number;
  successes: number;
  /** Recall only. */
  firstCallSuccesses?: number;
}

/**
 * One log entry. Type-specific fields are optional and only meaningful for their type;
 * `location` is free text for accidents and a TrainingLocation for training.
 */
export interface PuppyEvent {
  id: string;
  type: EventType;
  occurredAt: Date;
  createdAt: Date | null;
  updatedAt: Date | null;
  loggedBy: string;
  editedBy?: string;
  note?: string;
  deleted: boolean;
  // accident
  kind?: 'pee' | 'poop';
  location?: string;
  // ate
  meal?: Meal;
  scheduledFor?: Date | null;
  // weight
  value?: number;
  unit?: WeightUnit;
  method?: WeightMethod;
  // training
  durationMin?: number;
  commands?: CommandResult[];
  ladderRung?: number;
  // socialization
  category?: SocialCategory;
  // nap_end / sleep_end
  startEventId?: string;
}

export interface FeedingSlot {
  label: string;
  /** "HH:mm", 24-hour, device-local. */
  time: string;
}

export interface ScheduleVersion {
  /** "YYYY-MM-DD": first local day this schedule applies to. */
  effectiveDate: string;
  schedule: FeedingSlot[];
}

export type Phase = 1 | 2 | 3 | 4;

export interface Profile {
  dogName: string;
  /** "YYYY-MM-DD" */
  birthDate: string;
  /** "YYYY-MM-DD" */
  homeDate: string;
  members: Record<string, string>;
  weightUnit: WeightUnit;
  feedingSchedule: FeedingSlot[];
  feedingScheduleHistory: ScheduleVersion[];
  currentPhase: Phase;
}

export type MilestoneStatus = 'not_started' | 'in_progress' | 'done';
export type MilestoneKind = 'milestone' | 'rung' | 'checklist';

export interface Milestone {
  id: string;
  kind: MilestoneKind;
  title: string;
  phase: Phase;
  order: number;
  /** Human label such as "10–12 weeks"; null for rungs and checklist items. */
  targetLabel: string | null;
  /** Target window as days of age; null for rungs and checklist items. */
  targetMinDays: number | null;
  targetMaxDays: number | null;
  status: MilestoneStatus;
  achievedAt: Date | null;
  notes: string;
  updatedBy: string | null;
  /** Command ids whose stats are shown next to this milestone. */
  commandIds?: string[];
}

export interface SuggestionRules {
  afterWakeMin: number;
  afterMealMin: number;
  afterDrinkMin: number;
  maxAwakeGapMin: number;
}

export interface Suggestions {
  generatedAt: string;
  generatedBy: string;
  basedOnDataThrough: string;
  summary: string;
  pottySchedule: { time: string; reason: string }[];
  rules: SuggestionRules;
  napWindows: { start: string; end: string }[];
  feedingNotes?: string;
  weightNote?: string;
  trainingFocus: { commandId: string; why: string }[];
  milestoneNotes: { milestoneId: string; note: string }[];
  watchouts: string[];
}
