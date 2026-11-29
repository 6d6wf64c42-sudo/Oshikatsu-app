import { isValidISODate, parseISODate } from './dates';

export type SpendItem = {
  oshiId: string;
  amount: number;
  quantity?: number;
  purchasedAt: string;
  createdAt?: string;
  opened?: boolean;
  goodsStatus?: 'wanted' | 'reserved' | 'awaiting_payment' | 'unopened' | 'opened';
};

/** 欲しいは支出に入れない。予約中と支払い待ちは予定。それ以外は確定。状態が無い古い記録は確定。 */
export function spendClass(item: { goodsStatus?: SpendItem['goodsStatus'] }): 'confirmed' | 'planned' | 'excluded' {
  if (!item.goodsStatus || item.goodsStatus === 'unopened' || item.goodsStatus === 'opened') return 'confirmed';
  if (item.goodsStatus === 'reserved' || item.goodsStatus === 'awaiting_payment') return 'planned';
  return 'excluded';
}

export type OshiSlice = {
  id: string;
  name: string;
  color: string;
};

export type MonthSummary = {
  total: number;
  count: number;
};

export type OshiBreakdownRow = {
  oshiId: string;
  name: string;
  color: string;
  total: number;
  count: number;
  ratio: number;
};

export type DateGroup<T> = {
  date: string;
  items: T[];
};

export type PurchaseFilter = {
  oshiId?: string | null;
  year?: number | null;
  month?: number | null;
  unopenedOnly?: boolean;
};

/** 金額は税込の支払合計。個数は記録用で、月次の支出には掛けない。 */
export function purchasesInMonth<T extends { purchasedAt: string }>(
  items: T[],
  year: number,
  month: number,
): T[] {
  return items.filter((item) => {
    if (!isValidISODate(item.purchasedAt)) return false;
    const parsed = parseISODate(item.purchasedAt);
    return parsed?.year === year && parsed.month === month;
  });
}

export function monthSummary(items: SpendItem[], year: number, month: number): MonthSummary {
  const rows = purchasesInMonth(items, year, month).filter((row) => spendClass(row) === 'confirmed');
  return {
    total: rows.reduce((sum, row) => sum + row.amount, 0),
    count: rows.length,
  };
}

export function plannedSpend(items: SpendItem[], year: number, month: number): MonthSummary {
  const rows = purchasesInMonth(items, year, month).filter((row) => spendClass(row) === 'planned');
  return {
    total: rows.reduce((sum, row) => sum + row.amount, 0),
    count: rows.length,
  };
}

export function breakdownByOshi(
  items: SpendItem[],
  oshis: OshiSlice[],
  year: number,
  month: number,
): OshiBreakdownRow[] {
  const rows = purchasesInMonth(items, year, month);
  const totals = new Map<string, { total: number; count: number }>();
  for (const row of rows) {
    const current = totals.get(row.oshiId) ?? { total: 0, count: 0 };
    current.total += row.amount;
    current.count += 1;
    totals.set(row.oshiId, current);
  }
  const max = Math.max(0, ...Array.from(totals.values(), (value) => value.total));
  const oshiById = new Map(oshis.map((oshi) => [oshi.id, oshi]));
  return Array.from(totals.entries())
    .map(([oshiId, value]) => {
      const oshi = oshiById.get(oshiId);
      return {
        oshiId,
        name: oshi?.name ?? '削除された推し',
        color: oshi?.color ?? '#8A7B72',
        total: value.total,
        count: value.count,
        ratio: max > 0 ? value.total / max : 0,
      };
    })
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'ja'));
}

export function groupByDate<T extends { purchasedAt: string; createdAt?: string }>(
  items: T[],
  year: number,
  month: number,
): DateGroup<T>[] {
  const rows = purchasesInMonth(items, year, month);
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const list = groups.get(row.purchasedAt) ?? [];
    list.push(row);
    groups.set(row.purchasedAt, list);
  }
  return Array.from(groups.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, grouped]) => ({
      date,
      items: [...grouped].sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
    }));
}

export function filterPurchases<
  T extends { oshiId: string; purchasedAt: string; opened: boolean; goodsStatus?: SpendItem['goodsStatus'] },
>(items: T[], filter: PurchaseFilter): T[] {
  return items.filter((item) => {
    if (filter.oshiId && item.oshiId !== filter.oshiId) return false;
    const unopened = item.goodsStatus ? item.goodsStatus === 'unopened' : !item.opened;
    if (filter.unopenedOnly && !unopened) return false;
    if (filter.year != null && filter.month != null) {
      if (!isValidISODate(item.purchasedAt)) return false;
      const parsed = parseISODate(item.purchasedAt);
      if (!parsed || parsed.year !== filter.year || parsed.month !== filter.month) return false;
    }
    return true;
  });
}

export function recentPurchases<T extends { createdAt: string }>(items: T[], limit = 8): T[] {
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
}

export function totalForOshi(
  items: { oshiId: string; amount: number; goodsStatus?: SpendItem['goodsStatus'] }[],
  oshiId: string,
): { total: number; count: number } {
  let total = 0;
  let count = 0;
  for (const item of items) {
    if (item.oshiId !== oshiId || spendClass(item) !== 'confirmed') continue;
    total += item.amount;
    count += 1;
  }
  return { total, count };
}

export function formatYen(amount: number): string {
  const rounded = Math.round(amount);
  const sign = rounded < 0 ? '-' : '';
  const digits = Math.abs(rounded).toString();
  const withComma = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}¥${withComma}`;
}

export function parseYenInput(input: string): number | null {
  const trimmed = input.trim().replace(/[¥￥,\s]/g, '');
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isSafeInteger(value) || value > 100_000_000) return null;
  return value;
}
