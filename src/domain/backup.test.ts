import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';

import { createBackupData, deserializeBackup, serializeBackup } from './backup';
import type { Oshi, Purchase } from './types';

function oshi(overrides: Partial<Oshi> = {}): Oshi {
  return {
    id: 'oshi-1',
    name: '花子',
    color: '#C5365F',
    imagePath: 'images/oshi/oshi-1.jpg',
    shopLinks: [{ id: 'link-1', label: '公式', url: 'https://shop.example/hana' }],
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
    purchaseUrl: 'https://shop.example/item',
    memo: '会場',
    photoPaths: ['images/purchase/purchase-1/a.jpg'],
    createdAt: '2026-11-29T01:00:00.000Z',
    updatedAt: '2026-11-29T01:00:00.000Z',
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
    expect(restored.data.version).toBe(1);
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
      deserializeBackup(zipSync({ 'data.json': strToU8(JSON.stringify({ version: 2 })) })),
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
