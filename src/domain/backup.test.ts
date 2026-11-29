import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { createBackupData, deserializeBackup, serializeBackup } from './backup';
import type { Anniversary, FanEvent, Oshi, Purchase } from './types';

function oshi(overrides: Partial<Oshi> = {}): Oshi {
  return {
    id: 'oshi-1',
    name: '花子',
    color: '#C5365F',
    imagePath: 'images/oshi/oshi-1.jpg',
    shopLinks: [{ id: 'link-1', label: '公式', url: 'https://shop.example/hana' }],
    startedOn: '2020-04-01',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-02T00:00:00.000Z',
    ...overrides,
  };
}

function purchase(overrides: Partial<Purchase> = {}): Purchase {
  return {
    id: 'purchase-1',
    oshiId: 'oshi-1',
    productName: 'アクリルスタンド',
    amount: 1650,
    quantity: 2,
    purchasedAt: '2026-11-29',
    opened: false,
    goodsStatus: 'unopened',
    tradeStatus: 'none',
    tradeMemo: '',
    eventId: null,
    category: 'goods',
    purchaseUrl: 'https://shop.example/item',
    memo: '会場',
    photoPaths: ['images/purchase/purchase-1/a.jpg'],
    createdAt: '2026-11-29T01:00:00.000Z',
    updatedAt: '2026-11-29T01:00:00.000Z',
    ...overrides,
  };
}

function anniversary(overrides: Partial<Anniversary> = {}): Anniversary {
  return {
    id: 'ann-1',
    oshiId: 'oshi-1',
    kind: 'birthday',
    title: '誕生日',
    date: '2001-12-02',
    repeatsYearly: true,
    shopUrl: 'https://shop.example/birthday',
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

function fanEvent(overrides: Partial<FanEvent> = {}): FanEvent {
  return {
    id: 'event-1',
    oshiId: 'oshi-1',
    title: '東京公演',
    date: '2026-12-24',
    venue: '武道館',
    ticketStatus: 'attended',
    seat: 'アリーナ 12',
    ticketUrl: 'https://shop.example/ticket',
    memo: 'ペンライト',
    attendancePrompted: true,
    photoPaths: [],
    createdAt: '2026-11-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('backup serialization', () => {
  it('round-trips data.json and image bytes', () => {
    const data = createBackupData({
      oshis: [oshi()],
      purchases: [purchase()],
      lastBackupAt: '2026-11-29T03:00:00.000Z',
      exportedAt: '2026-11-29T03:00:00.000Z',
    });
    const portrait = new Uint8Array([1, 2, 3, 4]);
    const goods = new Uint8Array([9, 8, 7]);
    const zip = serializeBackup(data, {
      'images/oshi/oshi-1.jpg': portrait,
      'images/purchase/purchase-1/a.jpg': goods,
    });
    const restored = deserializeBackup(zip);
    expect(restored.data.version).toBe(3);
    expect(restored.data.anniversaries).toEqual([]);
    expect(restored.data.meta.mainOshiId).toBeNull();
    expect(restored.data.oshis[0]?.name).toBe('花子');
    expect(restored.data.oshis[0]?.shopLinks[0]?.url).toBe('https://shop.example/hana');
    expect(restored.data.purchases[0]).toMatchObject({
      productName: 'アクリルスタンド',
      amount: 1650,
      quantity: 2,
      opened: false,
    });
    expect(Array.from(restored.files['images/oshi/oshi-1.jpg'] ?? [])).toEqual([1, 2, 3, 4]);
    expect(Array.from(restored.files['images/purchase/purchase-1/a.jpg'] ?? [])).toEqual([9, 8, 7]);
  });

  it('ignores non-image entries and normalizes hex colors', () => {
    const data = createBackupData({
      oshis: [oshi({ color: '#c36' })],
      purchases: [purchase({ photoPaths: [] })],
      lastBackupAt: null,
      exportedAt: '2026-11-29T00:00:00.000Z',
    });
    const normalized = deserializeBackup(serializeBackup(data, { 'images/oshi/oshi-1.jpg': new Uint8Array([7]) }));
    expect(normalized.data.oshis[0]?.color).toBe('#CC3366');
    const withNote = zipSync({
      'data.json': strToU8(JSON.stringify(normalized.data)),
      'images/oshi/oshi-1.jpg': new Uint8Array([7]),
      'notes.txt': strToU8('ignore me'),
    });
    const restored = deserializeBackup(withNote);
    expect(restored.files['notes.txt']).toBeUndefined();
    expect(Array.from(restored.files['images/oshi/oshi-1.jpg'] ?? [])).toEqual([7]);
  });

  it('rejects a missing manifest, an unknown version, a bad image path, and an unknown oshi', () => {
    expect(() => deserializeBackup(zipSync({ 'readme.txt': strToU8('hi') }))).toThrow(/data\.json/);
    expect(() =>
      deserializeBackup(zipSync({ 'data.json': strToU8(JSON.stringify({ version: 99 })) })),
    ).toThrow(/バージョン/);

    const data = createBackupData({
      oshis: [oshi()],
      purchases: [purchase()],
      lastBackupAt: null,
      exportedAt: '2026-11-29T00:00:00.000Z',
    });
    expect(() => serializeBackup(data, { 'images/../secret.jpg': new Uint8Array([1]) })).toThrow(/画像パス/);

    const orphan = createBackupData({
      oshis: [oshi()],
      purchases: [purchase({ oshiId: 'missing' })],
      lastBackupAt: null,
      exportedAt: '2026-11-29T00:00:00.000Z',
    });
    expect(() => serializeBackup(orphan, {})).toThrow(/推しが見つかりません/);
  });

  it('round-trips anniversaries and the main oshi, and still reads a version 1 archive', () => {
    const data = createBackupData({
      oshis: [oshi()],
      purchases: [purchase({ photoPaths: [] })],
      anniversaries: [anniversary()],
      mainOshiId: 'oshi-1',
      lastBackupAt: null,
      exportedAt: '2026-11-29T00:00:00.000Z',
    });
    const restored = deserializeBackup(serializeBackup(data, {}));
    expect(restored.data.version).toBe(3);
    expect(restored.data.meta.mainOshiId).toBe('oshi-1');
    expect(restored.data.anniversaries[0]).toMatchObject({ title: '誕生日', repeatsYearly: true, kind: 'birthday' });

    const { startedOn: _startedOn, ...legacyOshi } = oshi();
    const legacyPurchase = purchase({ photoPaths: [] });
    const {
      goodsStatus: _status,
      tradeStatus: _trade,
      tradeMemo: _memo,
      eventId: _eventId,
      category: _category,
      ...legacyPurchaseFields
    } = legacyPurchase;
    const legacy = {
      version: 1,
      exportedAt: '2026-11-01T00:00:00.000Z',
      oshis: [legacyOshi],
      purchases: [legacyPurchaseFields],
      meta: { lastBackupAt: '2026-10-01T00:00:00.000Z' },
    };
    const fromV1 = deserializeBackup(zipSync({ 'data.json': strToU8(JSON.stringify(legacy)) }));
    expect(fromV1.data.version).toBe(3);
    expect(fromV1.data.anniversaries).toEqual([]);
    expect(fromV1.data.events).toEqual([]);
    expect(fromV1.data.purchases[0]?.goodsStatus).toBe('unopened');
    expect(fromV1.data.purchases[0]?.category).toBe('goods');
    expect(fromV1.data.meta.monthlyBudget).toBeNull();
    expect(fromV1.data.meta.mainOshiId).toBeNull();
    expect(fromV1.data.meta.lastBackupAt).toBe('2026-10-01T00:00:00.000Z');
    expect(fromV1.data.oshis[0]?.name).toBe('花子');
    expect(fromV1.data.oshis[0]?.startedOn).toBeNull();

    const openedPurchase = purchase({ id: 'purchase-opened', opened: true, photoPaths: [] });
    const { goodsStatus: _openedStatus, tradeStatus: _openedTrade, tradeMemo: _openedMemo, eventId: _openedEvent, category: _openedCategory, ...legacyOpened } =
      openedPurchase;
    const openedLegacy = { ...legacy, purchases: [legacyOpened] };
    const opened = deserializeBackup(zipSync({ 'data.json': strToU8(JSON.stringify(openedLegacy)) }));
    expect(opened.data.purchases[0]?.goodsStatus).toBe('opened');
    expect(opened.data.purchases[0]?.opened).toBe(true);
  });

  it('round-trips version 3 events, budget, status, and the day you started', () => {
    const data = createBackupData({
      oshis: [oshi()],
      purchases: [
        purchase({
          goodsStatus: 'reserved',
          opened: false,
          tradeStatus: 'tradable',
          tradeMemo: '同種と交換',
          category: 'ticket',
          eventId: 'event-1',
          photoPaths: [],
        }),
      ],
      anniversaries: [anniversary()],
      events: [fanEvent()],
      mainOshiId: 'oshi-1',
      monthlyBudget: 20000,
      lastBackupAt: null,
      exportedAt: '2026-11-29T00:00:00.000Z',
    });
    const restored = deserializeBackup(serializeBackup(data, {}));
    expect(restored.data.events[0]).toMatchObject({ title: '東京公演', ticketStatus: 'attended', venue: '武道館' });
    expect(restored.data.purchases[0]).toMatchObject({
      goodsStatus: 'reserved',
      tradeStatus: 'tradable',
      tradeMemo: '同種と交換',
      category: 'ticket',
      eventId: 'event-1',
    });
    expect(restored.data.meta.monthlyBudget).toBe(20000);
    expect(restored.data.oshis[0]?.startedOn).toBe('2020-04-01');
    expect(restored.data.anniversaries[0]?.title).toBe('誕生日');
  });

  it('rejects a non-integer amount', () => {
    const data = createBackupData({
      oshis: [oshi()],
      purchases: [purchase()],
      lastBackupAt: null,
      exportedAt: '2026-11-29T00:00:00.000Z',
    });
    const broken = {
      ...data,
      purchases: [{ ...data.purchases[0], amount: 10.5 }],
    };
    expect(() => deserializeBackup(zipSync({ 'data.json': strToU8(JSON.stringify(broken)) }))).toThrow(/金額/);
  });
});
