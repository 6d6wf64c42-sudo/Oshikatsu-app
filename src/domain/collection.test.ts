import { describe, expect, it } from 'vitest';

import { buildShelves } from './collection';
import type { Purchase } from './types';

function purchase(overrides: Partial<Purchase>): Purchase {
  return {
    id: 'p',
    oshiId: 'h',
    productName: '缶バッジ',
    amount: 500,
    quantity: 1,
    purchasedAt: '2026-11-01',
    opened: false,
    goodsStatus: 'unopened',
    tradeStatus: 'none',
    tradeMemo: '',
    eventId: null,
    category: 'goods',
    purchaseUrl: null,
    memo: '',
    photoPaths: [],
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('buildShelves', () => {
  it('groups the same goods, sums quantity, and keeps an unopened badge', () => {
    const shelves = buildShelves([
      purchase({ id: 'old', quantity: 10, opened: true, goodsStatus: 'opened', createdAt: '2026-10-01T00:00:00.000Z', photoPaths: ['images/purchase/old/a.jpg'] }),
      purchase({ id: 'new', quantity: 2, opened: false, createdAt: '2026-11-02T00:00:00.000Z', photoPaths: ['images/purchase/new/a.jpg'], productName: ' 缶バッジ ' }),
      purchase({ id: 'other', oshiId: 'm', productName: 'アクスタ', quantity: 1, photoPaths: ['images/purchase/m/a.jpg'] }),
    ]);
    const hana = shelves.find((shelf) => shelf.oshiId === 'h');
    expect(hana?.totalQuantity).toBe(12);
    expect(hana?.cards).toHaveLength(1);
    expect(hana?.cards[0]).toMatchObject({
      productName: '缶バッジ',
      quantity: 12,
      hasUnopened: true,
      unopenedCount: 2,
      latestPurchaseId: 'new',
      photoPath: 'images/purchase/new/a.jpg',
    });
    expect(shelves.find((shelf) => shelf.oshiId === 'm')?.cards[0]?.productName).toBe('アクスタ');
  });
});