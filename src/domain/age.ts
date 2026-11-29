import { HOLDING_LIMIT_CAP_HOURS } from './constants';
import { calendarDaysBetween, parseDateKey } from './time';

export const DAYS_PER_MONTH = 30.4375;

export function ageInDays(birthDate: string, now: Date): number {
  return calendarDaysBetween(parseDateKey(birthDate), now);
}

export function ageInMonths(ageDays: number): number {
  return ageDays / DAYS_PER_MONTH;
}

/** Whole calendar months from birth to now (day-of-month aware). */
function wholeMonths(birth: Date, now: Date): number {
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + now.getMonth() - birth.getMonth();
  if (now.getDate() < birth.getDate()) months -= 1;
  return Math.max(0, months);
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/**
 * "9 weeks 2 days" through 16 weeks, then "4 months 1 week", then "1 year 3 months".
 */
export function formatAge(birthDate: string, now: Date): string {
  const days = ageInDays(birthDate, now);
  if (days < 0) return 'Not born yet';
  if (days < 7) return plural(days, 'day');
  if (days < 16 * 7) {
    const w = Math.floor(days / 7);
    const d = days % 7;
    return d ? `${plural(w, 'week')} ${plural(d, 'day')}` : plural(w, 'week');
  }
  const birth = parseDateKey(birthDate);
  const months = wholeMonths(birth, now);
  if (months < 12) {
    const anchor = new Date(birth);
    anchor.setMonth(anchor.getMonth() + months);
    const w = Math.floor(calendarDaysBetween(anchor, now) / 7);
    return w ? `${plural(months, 'month')} ${plural(w, 'week')}` : plural(months, 'month');
  }
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m ? `${plural(y, 'year')} ${plural(m, 'month')}` : plural(y, 'year');
}

/** Roughly (age in months + 1) hours, capped. */
export function holdingLimitHours(ageDays: number): number {
  return Math.min(HOLDING_LIMIT_CAP_HOURS, ageInMonths(Math.max(0, ageDays)) + 1);
}

/** Days of age on the date `months` calendar months (plus `weeks`) after birth. */
export function ageDaysAt(birthDate: string, spec: { weeks?: number; months?: number }): number {
  const birth = parseDateKey(birthDate);
  const target = new Date(birth);
  if (spec.months) {
    const day = target.getDate();
    target.setDate(1);
    target.setMonth(target.getMonth() + spec.months);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(day, lastDay));
  }
  if (spec.weeks) target.setDate(target.getDate() + spec.weeks * 7);
  return calendarDaysBetween(birth, target);
}

export function dateAtAge(birthDate: string, ageDays: number): Date {
  const d = parseDateKey(birthDate);
  d.setDate(d.getDate() + ageDays);
  return d;
}
