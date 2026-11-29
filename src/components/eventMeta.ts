import { EVENT_LABEL } from '../data/quicklog';
import { commandLabel } from '../domain/commands';
import type { EventType, PuppyEvent } from '../domain/types';
import { convertWeight, round1 } from '../domain/weight';
import type { IconName } from './Icon';

/** Semantic color token (see styles) and icon for each event type. */
export const EVENT_META: Record<EventType, { icon: IconName; tone: string }> = {
  ate: { icon: 'bowl', tone: 'meal' },
  pee: { icon: 'droplet', tone: 'pee' },
  poop: { icon: 'poop', tone: 'poop' },
  accident: { icon: 'alert', tone: 'accident' },
  drank_a_lot: { icon: 'cup', tone: 'drink' },
  nap_start: { icon: 'moon', tone: 'sleep' },
  nap_end: { icon: 'sun', tone: 'sleep' },
  sleep_start: { icon: 'bed', tone: 'sleep' },
  sleep_end: { icon: 'sun', tone: 'sleep' },
  training: { icon: 'target', tone: 'training' },
  socialization: { icon: 'users', tone: 'social' },
  weight: { icon: 'scale', tone: 'weight' },
};

const MEAL_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };
export const SOCIAL_LABEL: Record<string, string> = {
  people: 'People',
  dogs: 'Dogs',
  sounds: 'Sounds',
  surfaces: 'Surfaces',
  vehicles: 'Vehicles',
  places: 'Places',
  handling: 'Handling',
  other: 'Other',
};
export const LOCATION_LABEL: Record<string, string> = {
  home: 'Home',
  yard: 'Yard',
  quiet_outdoors: 'Quiet outdoors',
  busy_place: 'Busy place',
};
export const METHOD_LABEL: Record<string, string> = {
  home_scale: 'Home scale',
  vet: 'Vet',
  other: 'Other',
};

/** Title and one-line detail for a timeline row. */
export function describeEvent(e: PuppyEvent, unit: 'lb' | 'kg'): { title: string; detail: string } {
  switch (e.type) {
    case 'ate':
      return { title: e.meal ? MEAL_LABEL[e.meal] : 'Ate', detail: '' };
    case 'accident':
      return {
        title: `Accident · ${e.kind === 'poop' ? 'poop' : 'pee'}`,
        detail: e.location ?? '',
      };
    case 'weight': {
      const v = convertWeight(e.value ?? 0, e.unit ?? 'lb', unit);
      return {
        title: `${round1(v)} ${unit}`,
        detail: e.method ? (METHOD_LABEL[e.method] ?? '') : '',
      };
    }
    case 'training':
      return {
        title: `Training · ${e.durationMin ?? 0} min`,
        detail: [
          e.location ? LOCATION_LABEL[e.location] : '',
          (e.commands ?? [])
            .map((c) => `${commandLabel(c.commandId)} ${c.successes}/${c.attempts}`)
            .join(', '),
        ]
          .filter(Boolean)
          .join(' · '),
      };
    case 'socialization':
      return { title: 'Socialization', detail: e.category ? (SOCIAL_LABEL[e.category] ?? '') : '' };
    default:
      return { title: EVENT_LABEL[e.type], detail: '' };
  }
}
