import { describe, expect, it } from 'vitest';

import { goodsStatusFromOpened } from './fan';
import {
  attendanceCount,
  budgetLevel,
  budgetMessage,
  collectionPoints,
  daysAsFan,
  filterGoods,
  shouldPromptAttended,
} from './fan';
import { monthSummary, spendClass, totalForOshi } from './money';
import type { GoodsStatus, Purchase, TradeStatus } from './types';

function purchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: 'p',
    oshiId: 'h',
    productName: '缶バッジ',
    amount: 1000,
    quantity: 2,
    purchasedAt: '2026-11-10',
    opened: false,
    goodsStatus: 'unopened',
    tradeStatus: 'none',
    tradeMemo: '',
    eventId: null,
    category: 'goods',
    purchaseUrl: null,
    memo: '',
    photoPaths: [],
    createdAt: '2026-11-10T00:00:00.000Z',
    updatedAt: '2026-11-10T00:00:00.000Z',
    ...overrides,
  };
}

describe('goods status and spending', () => {
  it('maps the old opened flag and keeps wanted out of totals', () => {
    expect(goodsStatusFromOpened(true)).toBe('opened');
    expect(goodsStatusFromOpened(false)).toBe('unopened');
    expect(spendClass({})).toBe('confirmed');
    expect(spendClass({ goodsStatus: 'wanted' })).toBe('excluded');
    expect(spendClass({ goodsStatus: 'reserved' })).toBe('planned');
    expect(spendClass({ goodsStatus: 'awaiting_payment' })).toBe('planned');
    const items = [
      purchase({ id: 'paid', amount: 1500, goodsStatus: 'opened', opened: true }),
      purchase({ id: 'wish', amount: 9000, goodsStatus: 'wanted', opened: false }),
      purchase({ id: 'hold', amount: 400, goodsStatus: 'reserved', opened: false }),
      purchase({ id: 'gone', amount: 700, goodsStatus: 'opened', tradeStatus: 'transferred', opened: true }),
    ];
    expect(monthSummary(items, 2026, 11)).toEqual({ total: 2200, count: 2 });
    expect(totalForOshi(items, 'h')).toEqual({ total: 2200, count: 2 });
    expect(collectionPoints(items)).toBe(2 + 2 + 2);
  });
});

describe('budget warnings', () => {
  it('stays quiet without a budget and flags 80 percent and overruns', () => {
    expect(budgetLevel(100, 0, null)).toBe('unset');
    expect(budgetMessage('unset')).toBeNull();
    expect(budgetLevel(799, 0, 1000)).toBe('ok');
    expect(budgetLevel(500, 300, 1000)).toBe('near');
    expect(budgetMessage('near')).toBe('このままだと予算に近づいています');
    expect(budgetLevel(700, 400, 1000)).toBe('over');
    expect(budgetMessage('over')).toBe('今月の予算を超えています');
    expect(budgetLevel(1200, 100, 1000)).toBe('over_confirmed');
    expect(budgetMessage('over_confirmed')).toBe('確定の支出だけで予算を超えています');
    expect(budgetLevel(0, 0, 0)).toBe('ok');
    expect(budgetLevel(1, 0, 0)).toBe('over_confirmed');
  });
});

describe('attendance and fan days', () => {
  it('counts only attended events', () => {
    const events = [
      { oshiId: 'h', ticketStatus: 'attended' as const },
      { oshiId: 'h', ticketStatus: 'paid' as const },
      { oshiId: 'm', ticketStatus: 'attended' as const },
    ];
    expect(attendanceCount(events)).toBe(2);
    expect(attendanceCount(events, 'h')).toBe(1);
  });

  it('counts the start day as day one', () => {
    expect(daysAsFan('2026-11-29', '2026-11-29')).toBe(1);
    expect(daysAsFan('2026-11-27', '2026-11-29')).toBe(3);
    expect(daysAsFan('2026-12-01', '2026-11-29')).toBeNull();
    expect(daysAsFan(null, '2026-11-29')).toBeNull();
  });

  it('asks to mark attendance only once after the day has passed', () => {
    expect(
      shouldPromptAttended(
        { date: '2026-11-01', ticketStatus: 'paid', attendancePrompted: false },
        '2026-11-29',
      ),
    ).toBe(true);
    expect(
      shouldPromptAttended(
        { date: '2026-11-01', ticketStatus: 'paid', attendancePrompted: true },
        '2026-11-29',
      ),
    ).toBe(false);
    expect(
      shouldPromptAttended(
        { date: '2026-11-01', ticketStatus: 'lost', attendancePrompted: false },
        '2026-11-29',
      ),
    ).toBe(false);
    expect(
      shouldPromptAttended(
        { date: '2026-12-01', ticketStatus: 'won', attendancePrompted: false },
        '2026-11-29',
      ),
    ).toBe(false);
  });
});

describe('goods search', () => {
  it('matches a name fragment and filters by status and tradable', () => {
    const items = [
      purchase({ id: 'badge', productName: '缶バッジ', memo: '夏', goodsStatus: 'unopened', tradeStatus: 'tradable' }),
      purchase({ id: 'stand', productName: 'アクスタ', memo: '会場', goodsStatus: 'opened', tradeStatus: 'none' }),
      purchase({ id: 'wish', productName: 'タペストリー', goodsStatus: 'wanted', tradeStatus: 'none' }),
    ];
    const names = new Map([['h', '花子']]);
    expect(filterGoods(items, names, { query: 'バッジ' }).map((item) => item.id)).toEqual(['badge']);
    expect(filterGoods(items, names, { query: '花' }).map((item) => item.id)).toEqual(['badge', 'stand', 'wish']);
    expect(filterGoods(items, names, { goodsStatus: 'wanted' as GoodsStatus }).map((item) => item.id)).toEqual(['wish']);
    expect(filterGoods(items, names, { tradableOnly: true }).map((item) => item.id)).toEqual(['badge']);
    expect(filterGoods(items, names, { unopenedOnly: true, query: '缶' }).map((item) => item.id)).toEqual(['badge']);
    const trade: TradeStatus = 'tradable';
    expect(trade).toBe('tradable');
  });
});
