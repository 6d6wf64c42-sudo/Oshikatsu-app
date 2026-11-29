import { formatISODate, isValidISODate, parseISODate } from './dates';
import type { Anniversary, AnniversaryKind } from './types';

export const ANNIVERSARY_KINDS: { id: AnniversaryKind; label: string }[] = [
  { id: 'birthday', label: '誕生日' },
  { id: 'debut', label: 'デビュー記念日' },
  { id: 'release', label: '発売日' },
  { id: 'event', label: 'イベント' },
];

export function anniversaryKindLabel(kind: AnniversaryKind): string {
  return ANNIVERSARY_KINDS.find((item) => item.id === kind)?.label ?? '記念日';
}

export function isAnniversaryKind(value: string): value is AnniversaryKind {
  return ANNIVERSARY_KINDS.some((item) => item.id === value);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const from = parseISODate(fromISO);
  const to = parseISODate(toISO);
  if (!from || !to || !isValidISODate(fromISO) || !isValidISODate(toISO)) {
    throw new Error('日付が不正です');
  }
  const start = Date.UTC(from.year, from.month - 1, from.day);
  const end = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((end - start) / 86_400_000);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Feb 29 repeats as Feb 28 in a non-leap year so the day still lands in February. */
export function occurrenceInYear(month: number, day: number, year: number): string {
  const candidate = `${year}-${pad(month)}-${pad(day)}`;
  if (isValidISODate(candidate)) return candidate;
  if (month === 2 && day === 29) return `${year}-02-28`;
  const fallback = new Date(year, month - 1, day);
  return formatISODate(fallback);
}

export function nextOccurrence(date: string, repeatsYearly: boolean, today: string): string | null {
  if (!isValidISODate(date) || !isValidISODate(today)) return null;
  if (!repeatsYearly) return daysBetween(today, date) >= 0 ? date : null;
  const parsed = parseISODate(date);
  const todayParts = parseISODate(today);
  if (!parsed || !todayParts) return null;
  const thisYear = occurrenceInYear(parsed.month, parsed.day, todayParts.year);
  if (daysBetween(today, thisYear) >= 0) return thisYear;
  return occurrenceInYear(parsed.month, parsed.day, todayParts.year + 1);
}

export type CountdownItem<T> = T & {
  nextDate: string;
  daysUntil: number;
};

export function upcomingCountdowns<T extends Pick<Anniversary, 'date' | 'repeatsYearly' | 'title'>>(
  items: T[],
  today: string,
  limit?: number,
): CountdownItem<T>[] {
  const rows = items.flatMap((item) => {
    const nextDate = nextOccurrence(item.date, item.repeatsYearly, today);
    if (!nextDate) return [];
    return [{ ...item, nextDate, daysUntil: daysBetween(today, nextDate) }];
  });
  rows.sort((a, b) => a.daysUntil - b.daysUntil || a.title.localeCompare(b.title, 'ja'));
  return typeof limit === 'number' ? rows.slice(0, limit) : rows;
}

export function countdownLabel(days: number): string {
  if (days === 0) return '今日';
  if (days > 0) return `あと${days}日`;
  return `${Math.abs(days)}日前`;
}
