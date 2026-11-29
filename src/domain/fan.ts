import { daysBetween } from './anniversary';
import { isValidISODate } from './dates';
import { plannedSpend, spendClass, type SpendItem } from './money';
import type { FanEvent, GoodsStatus, Purchase, PurchaseCategory, TicketStatus, TradeStatus } from './types';

export const GOODS_STATUS_LABEL: Record<GoodsStatus, string> = {
  wanted: '欲しい',
  reserved: '予約中',
  awaiting_payment: '支払い待ち',
  unopened: '未開封',
  opened: '開封済み',
};

export const TRADE_STATUS_LABEL: Record<TradeStatus, string> = {
  none: 'なし',
  tradable: '出せる',
  trading: '交渉中',
  transferred: '譲渡済み',
};

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  none: '未設定',
  applying: '申込中',
  won: '当選',
  lost: '落選',
  paid: '入金済み',
  attended: '参戦した',
  cancelled: 'キャンセル',
};

export const CATEGORY_LABEL: Record<PurchaseCategory, string> = {
  goods: 'グッズ',
  ticket: 'チケット',
  travel: '遠征',
  other: 'その他',
};

export function goodsStatusFromOpened(opened: boolean): GoodsStatus {
  return opened ? 'opened' : 'unopened';
}

export function isGoodsStatus(value: string): value is GoodsStatus {
  return value in GOODS_STATUS_LABEL;
}

export function isTradeStatus(value: string): value is TradeStatus {
  return value in TRADE_STATUS_LABEL;
}

export function isTicketStatus(value: string): value is TicketStatus {
  return value in TICKET_STATUS_LABEL;
}

export function isPurchaseCategory(value: string): value is PurchaseCategory {
  return value in CATEGORY_LABEL;
}

export type BudgetLevel = 'unset' | 'ok' | 'near' | 'over' | 'over_confirmed';

export function budgetLevel(confirmed: number, planned: number, budget: number | null): BudgetLevel {
  if (budget === null) return 'unset';
  if (confirmed > budget) return 'over_confirmed';
  if (confirmed + planned > budget) return 'over';
  if (budget > 0 && (confirmed + planned) / budget >= 0.8) return 'near';
  return 'ok';
}

export function budgetMessage(level: BudgetLevel): string | null {
  if (level === 'near') return 'このままだと予算に近づいています';
  if (level === 'over') return '今月の予算を超えています';
  if (level === 'over_confirmed') return '確定の支出だけで予算を超えています';
  return null;
}

export function attendanceCount(events: Pick<FanEvent, 'ticketStatus' | 'oshiId'>[], oshiId?: string): number {
  return events.filter((event) => event.ticketStatus === 'attended' && (!oshiId || event.oshiId === oshiId)).length;
}

export function daysAsFan(startedOn: string | null, today: string): number | null {
  if (!startedOn || !isValidISODate(startedOn) || !isValidISODate(today)) return null;
  const days = daysBetween(startedOn, today);
  if (days < 0) return null;
  return days + 1;
}

export function nextUpcomingEvent<T extends Pick<FanEvent, 'date' | 'ticketStatus'>>(
  events: T[],
  today: string,
): T | null {
  return (
    events
      .filter(
        (event) =>
          event.ticketStatus !== 'cancelled' &&
          event.ticketStatus !== 'lost' &&
          isValidISODate(event.date) &&
          daysBetween(today, event.date) >= 0,
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.ticketStatus.localeCompare(b.ticketStatus))[0] ?? null
  );
}

export function shouldPromptAttended(
  event: Pick<FanEvent, 'date' | 'ticketStatus' | 'attendancePrompted'>,
  today: string,
): boolean {
  if (event.attendancePrompted || !isValidISODate(event.date) || !isValidISODate(today)) return false;
  if (daysBetween(today, event.date) >= 0) return false;
  return !['lost', 'cancelled', 'none', 'attended'].includes(event.ticketStatus);
}

export type TodayTask = {
  id: string;
  title: string;
  detail: string;
};

export function todayTasks(
  events: FanEvent[],
  purchases: Array<Purchase & { eventDate?: string | null }>,
  today: string,
  limit = 3,
): TodayTask[] {
  const tasks: TodayTask[] = [];
  for (const event of events) {
    if (event.ticketStatus === 'won') {
      tasks.push({ id: `event-${event.id}`, title: event.title, detail: '当選しています。入金がまだです' });
    }
  }
  for (const purchase of purchases) {
    if (purchase.goodsStatus === 'awaiting_payment') {
      tasks.push({ id: `pay-${purchase.id}`, title: purchase.productName, detail: '支払い待ち' });
    }
    const overdue =
      purchase.goodsStatus === 'reserved' &&
      ((purchase.eventDate && isValidISODate(purchase.eventDate) && daysBetween(today, purchase.eventDate) < 0) ||
        (!purchase.eventId && isValidISODate(purchase.purchasedAt) && daysBetween(today, purchase.purchasedAt) < 0));
    if (overdue) {
      tasks.push({ id: `reserved-${purchase.id}`, title: purchase.productName, detail: '予約のまま日を過ぎています' });
    }
  }
  return tasks.slice(0, limit);
}

export type GoodsQuery = {
  query?: string;
  oshiId?: string | null;
  goodsStatus?: GoodsStatus | null;
  tradableOnly?: boolean;
  unopenedOnly?: boolean;
};

export function filterGoods<
  T extends {
    productName: string;
    memo: string;
    oshiId: string;
    goodsStatus: GoodsStatus;
    tradeStatus: TradeStatus;
    opened: boolean;
  },
>(items: T[], oshiNames: Map<string, string>, filter: GoodsQuery): T[] {
  const query = filter.query?.trim() ?? '';
  return items.filter((item) => {
    if (filter.oshiId && item.oshiId !== filter.oshiId) return false;
    if (filter.goodsStatus && item.goodsStatus !== filter.goodsStatus) return false;
    if (filter.tradableOnly && item.tradeStatus !== 'tradable') return false;
    if (filter.unopenedOnly && item.goodsStatus !== 'unopened') return false;
    if (!query) return true;
    const oshiName = oshiNames.get(item.oshiId) ?? '';
    return item.productName.includes(query) || item.memo.includes(query) || oshiName.includes(query);
  });
}

export function collectionPoints(items: Pick<Purchase, 'goodsStatus' | 'quantity'>[]): number {
  return items.filter((item) => spendClass(item) !== 'excluded').reduce((sum, item) => sum + item.quantity, 0);
}

export function unopenedPoints(items: Pick<Purchase, 'goodsStatus' | 'quantity'>[]): number {
  return items.filter((item) => item.goodsStatus === 'unopened').reduce((sum, item) => sum + item.quantity, 0);
}

export function categoryTotals(
  items: Array<SpendItem & { category?: PurchaseCategory }>,
  predicate: (item: SpendItem) => boolean,
): { category: PurchaseCategory; total: number; count: number }[] {
  const totals = new Map<PurchaseCategory, { total: number; count: number }>();
  for (const item of items) {
    if (!predicate(item) || spendClass(item) === 'excluded') continue;
    const category = item.category ?? 'goods';
    const current = totals.get(category) ?? { total: 0, count: 0 };
    if (spendClass(item) === 'confirmed') {
      current.total += item.amount;
      current.count += 1;
    }
    totals.set(category, current);
  }
  return (['goods', 'ticket', 'travel', 'other'] as PurchaseCategory[])
    .map((category) => ({ category, ...(totals.get(category) ?? { total: 0, count: 0 }) }))
    .filter((row) => row.count > 0);
}

export function monthBudgetSnapshot(items: SpendItem[], year: number, month: number, budget: number | null) {
  const confirmed = items
    .filter((item) => inMonthSafe(item, year, month) && spendClass(item) === 'confirmed')
    .reduce((sum, item) => sum + item.amount, 0);
  const planned = plannedSpend(items, year, month).total;
  return { confirmed, planned, budget, level: budgetLevel(confirmed, planned, budget) };
}

function inMonthSafe(item: SpendItem, year: number, month: number): boolean {
  if (!isValidISODate(item.purchasedAt)) return false;
  const [y, m] = item.purchasedAt.split('-').map(Number);
  return y === year && m === month;
}
