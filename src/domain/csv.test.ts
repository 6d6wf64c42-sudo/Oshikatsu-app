import { describe, expect, it } from 'vitest';

import { toSpendingCsv } from './csv';
import type { Oshi, Purchase } from './types';

const oshi: Oshi = {
  id: 'oshi-1',
  name: '花子',
  color: '#C5365F',
  imagePath: null,
  shopLinks: [],
  startedOn: null,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
};

function purchase(overrides: Partial<Purchase>): Purchase {
  return {
    id: 'p1',
    oshiId: 'oshi-1',
    productName: '缶バッジ',
    amount: 500,
    quantity: 1,
    purchasedAt: '2026-11-02',
    opened: false,
    goodsStatus: 'unopened',
    tradeStatus: 'none',
    tradeMemo: '',
    eventId: null,
    category: 'goods',
    purchaseUrl: null,
    memo: '',
    photoPaths: [],
    createdAt: '2026-11-02T00:00:00.000Z',
    updatedAt: '2026-11-02T00:00:00.000Z',
    ...overrides,
  };
}

describe('toSpendingCsv', () => {
  it('writes a UTF-8 BOM, Japanese headers, and escaped fields', () => {
    const csv = toSpendingCsv(
      [
        purchase({ id: 'older', purchasedAt: '2026-11-01', createdAt: '2026-11-01T00:00:00.000Z' }),
        purchase({
          id: 'newer',
          productName: '色紙, サイン',
          purchasedAt: '2026-11-03',
          opened: true,
          goodsStatus: 'opened',
          purchaseUrl: 'https://shop.example/a',
          memo: '彼は"限定"と言った',
          amount: 2200,
          quantity: 2,
          createdAt: '2026-11-03T00:00:00.000Z',
        }),
      ],
      [oshi],
    );
    expect(csv.startsWith('\uFEFF購入日,推し,商品名,金額,個数,開封状況,購入ページURL,メモ')).toBe(true);
    expect(csv).toContain('2026-11-03,花子,"色紙, サイン",2200,2,開封済み,https://shop.example/a,"彼は""限定""と言った"');
    expect(csv.indexOf('2026-11-03')).toBeLessThan(csv.indexOf('2026-11-01'));
    expect(csv).toContain('未開封');
  });
});
