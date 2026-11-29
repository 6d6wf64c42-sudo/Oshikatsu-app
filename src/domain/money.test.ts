import { describe, expect, it } from 'vitest';

import { shiftMonth } from './dates';
import {
  breakdownByOshi,
  filterPurchases,
  formatYen,
  groupByDate,
  monthSummary,
  parseYenInput,
  recentPurchases,
  totalForOshi,
} from './money';

const items = [
  { id: 'a', oshiId: 'h', amount: 1200, quantity: 2, purchasedAt: '2026-11-01', createdAt: '2026-11-01T01:00:00.000Z', opened: false },
  { id: 'b', oshiId: 'h', amount: 800, quantity: 1, purchasedAt: '2026-11-01', createdAt: '2026-11-01T09:00:00.000Z', opened: true },
  { id: 'c', oshiId: 'm', amount: 3000, quantity: 1, purchasedAt: '2026-11-30', createdAt: '2026-11-30T00:00:00.000Z', opened: false },
  { id: 'd', oshiId: 'm', amount: 500, quantity: 4, purchasedAt: '2026-12-01', createdAt: '2026-12-01T00:00:00.000Z', opened: false },
  { id: 'e', oshiId: 'h', amount: 100, quantity: 1, purchasedAt: '2026-10-31', createdAt: '2026-10-31T00:00:00.000Z', opened: false },
  { id: 'f', oshiId: 'h', amount: 50, quantity: 1, purchasedAt: '2026-02-29', createdAt: '2026-02-01T00:00:00.000Z', opened: false },
];

const oshis = [
  { id: 'h', name: '花', color: '#C5365F' },
  { id: 'm', name: '海', color: '#2A8A96' },
];

describe('monthSummary', () => {
  it('sums the line totals for the month without multiplying quantity', () => {
    expect(monthSummary(items, 2026, 11)).toEqual({ total: 5000, count: 3 });
  });

  it('includes the first and last day and excludes adjacent months', () => {
    expect(monthSummary(items, 2026, 10)).toEqual({ total: 100, count: 1 });
    expect(monthSummary(items, 2026, 12)).toEqual({ total: 500, count: 1 });
    expect(monthSummary(items, 2026, 9)).toEqual({ total: 0, count: 0 });
  });

  it('drops calendar-invalid dates', () => {
    expect(monthSummary(items, 2026, 2)).toEqual({ total: 0, count: 0 });
    expect(monthSummary([{ oshiId: 'h', amount: 400, purchasedAt: '2024-02-29' }], 2024, 2)).toEqual({
      total: 400,
      count: 1,
    });
  });
});

describe('breakdownByOshi', () => {
  it('sorts by total and scales bars against the largest oshi', () => {
    expect(breakdownByOshi(items, oshis, 2026, 11)).toEqual([
      { oshiId: 'm', name: '海', color: '#2A8A96', total: 3000, count: 1, ratio: 1 },
      { oshiId: 'h', name: '花', color: '#C5365F', total: 2000, count: 2, ratio: 2 / 3 },
    ]);
  });

  it('names a missing oshi', () => {
    const rows = breakdownByOshi(
      [{ oshiId: 'gone', amount: 10, purchasedAt: '2026-11-02' }],
      oshis,
      2026,
      11,
    );
    expect(rows[0]?.name).toBe('削除された推し');
  });
});

describe('groupByDate', () => {
  it('groups newest day first and newest record first within the day', () => {
    const groups = groupByDate(items, 2026, 11);
    expect(groups.map((group) => group.date)).toEqual(['2026-11-30', '2026-11-01']);
    expect(groups[1]?.items.map((item) => item.id)).toEqual(['b', 'a']);
  });
});

describe('filterPurchases', () => {
  it('filters by oshi, month, and unopened', () => {
    const unopened = filterPurchases(items, { year: 2026, month: 11, unopenedOnly: true });
    expect(unopened.map((item) => item.id)).toEqual(['a', 'c']);
    const hana = filterPurchases(items, { oshiId: 'h', year: 2026, month: 11 });
    expect(hana.map((item) => item.id)).toEqual(['a', 'b']);
  });
});

describe('recentPurchases and totals', () => {
  it('returns the newest records by createdAt', () => {
    expect(recentPurchases(items, 2).map((item) => item.id)).toEqual(['d', 'c']);
  });

  it('totals one oshi across months', () => {
    expect(totalForOshi(items, 'h')).toEqual({ total: 2150, count: 4 });
  });
});

describe('yen formatting', () => {
  it('formats and parses yen', () => {
    expect(formatYen(1234567)).toBe('¥1,234,567');
    expect(formatYen(0)).toBe('¥0');
    expect(parseYenInput('¥1,200')).toBe(1200);
    expect(parseYenInput('0')).toBe(0);
    expect(parseYenInput('')).toBeNull();
    expect(parseYenInput('12.5')).toBeNull();
    expect(parseYenInput('-1')).toBeNull();
  });
});

describe('shiftMonth', () => {
  it('crosses year boundaries', () => {
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
  });
});
