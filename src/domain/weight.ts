import { DAY } from './constants';
import type { PuppyEvent, WeightUnit } from './types';

export const KG_PER_LB = 0.45359237;

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  if (from === to) return value;
  return from === 'lb' ? value * KG_PER_LB : value / KG_PER_LB;
}

/** One decimal place, as entered and displayed. */
export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export interface WeightPoint {
  event: PuppyEvent;
  at: Date;
  value: number;
}

/** Weight entries in the requested unit, oldest first. */
export function weightSeries(events: PuppyEvent[], unit: WeightUnit): WeightPoint[] {
  return events
    .filter((e) => e.type === 'weight' && !e.deleted && typeof e.value === 'number')
    .sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime())
    .map((e) => ({
      event: e,
      at: e.occurredAt,
      value: convertWeight(e.value as number, e.unit ?? 'lb', unit),
    }));
}

export interface WeightStats {
  latest: WeightPoint | null;
  changeSinceLast: number | null;
  /** Average gain per week over the last 4 weeks; null without two points spanning 3+ days. */
  gainPerWeek: number | null;
  daysSinceLast: number | null;
}

export function weightStats(series: WeightPoint[], now: Date): WeightStats {
  const latest = series[series.length - 1] ?? null;
  const prev = series[series.length - 2] ?? null;
  let gainPerWeek: number | null = null;
  if (latest) {
    const windowStart = latest.at.getTime() - 28 * DAY;
    const first = series.find((p) => p.at.getTime() >= windowStart);
    if (first && first !== latest) {
      const spanDays = (latest.at.getTime() - first.at.getTime()) / DAY;
      if (spanDays >= 3) gainPerWeek = ((latest.value - first.value) / spanDays) * 7;
    }
  }
  return {
    latest,
    changeSinceLast: latest && prev ? latest.value - prev.value : null,
    gainPerWeek,
    daysSinceLast: latest ? Math.floor((now.getTime() - latest.at.getTime()) / DAY) : null,
  };
}
