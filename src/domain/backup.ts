import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

import { isAnniversaryKind } from './anniversary';
import { normalizeHexColor } from './color';
import { isValidISODate } from './dates';
import { assertImagePath } from './paths';
import type { Anniversary, Oshi, Purchase } from './types';
import { isHttpUrl } from './url';

export const BACKUP_VERSION = 2 as const;

const MAX_BACKUP_BYTES = 80 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2000;

export type BackupData = {
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  oshis: Oshi[];
  purchases: Purchase[];
  anniversaries: Anniversary[];
  meta: {
    lastBackupAt: string | null;
    mainOshiId: string | null;
  };
};

export function createBackupData(input: {
  oshis: Oshi[];
  purchases: Purchase[];
  anniversaries?: Anniversary[];
  lastBackupAt: string | null;
  mainOshiId?: string | null;
  exportedAt: string;
}): BackupData {
  return {
    version: BACKUP_VERSION,
    exportedAt: input.exportedAt,
    oshis: input.oshis,
    purchases: input.purchases,
    anniversaries: input.anniversaries ?? [],
    meta: { lastBackupAt: input.lastBackupAt, mainOshiId: input.mainOshiId ?? null },
  };
}

export function collectImagePaths(oshis: Oshi[], purchases: Purchase[]): string[] {
  const paths = new Set<string>();
  for (const oshi of oshis) {
    if (oshi.imagePath) paths.add(assertImagePath(oshi.imagePath));
  }
  for (const purchase of purchases) {
    for (const path of purchase.photoPaths) paths.add(assertImagePath(path));
  }
  return Array.from(paths);
}

export function serializeBackup(data: BackupData, files: Record<string, Uint8Array>): Uint8Array {
  const validated = validateBackupData(data);
  const entries: Record<string, Uint8Array> = {
    'data.json': strToU8(JSON.stringify(validated)),
  };
  for (const [path, bytes] of Object.entries(files)) {
    const safe = assertImagePath(path);
    if (bytes.byteLength > MAX_IMAGE_BYTES) {
      throw new Error('画像が大きすぎます');
    }
    entries[safe] = bytes;
  }
  return zipSync(entries);
}

export function deserializeBackup(bytes: Uint8Array): { data: BackupData; files: Record<string, Uint8Array> } {
  if (bytes.byteLength > MAX_BACKUP_BYTES) {
    throw new Error('ファイルが大きすぎます');
  }
  let unzipped: Record<string, Uint8Array>;
  try {
    unzipped = unzipSync(bytes);
  } catch {
    throw new Error('ZIPファイルを読み取れませんでした');
  }
  const names = Object.keys(unzipped);
  if (names.length > MAX_ZIP_ENTRIES) {
    throw new Error('ファイルの数が多すぎます');
  }
  const jsonBytes = unzipped['data.json'];
  if (!jsonBytes) throw new Error('data.json が見つかりません');
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(jsonBytes));
  } catch {
    throw new Error('data.json の形式が正しくありません');
  }
  const data = validateBackupData(parsed);
  const files: Record<string, Uint8Array> = {};
  for (const [name, content] of Object.entries(unzipped)) {
    if (name === 'data.json' || name.endsWith('/')) continue;
    if (!name.startsWith('images/')) continue;
    if (content.byteLength > MAX_IMAGE_BYTES) throw new Error('画像が大きすぎます');
    files[assertImagePath(name)] = content;
  }
  return { data, files };
}

export function validateBackupData(value: unknown): BackupData {
  const root = expectObject(value, 'バックアップ');
  if (root.version !== 1 && root.version !== BACKUP_VERSION) {
    throw new Error('対応していないバックアップのバージョンです');
  }
  if (typeof root.exportedAt !== 'string' || root.exportedAt.trim() === '') {
    throw new Error('書き出し日時が不正です');
  }
  const meta = expectObject(root.meta, 'メタ情報');
  if (meta.lastBackupAt !== null && typeof meta.lastBackupAt !== 'string') {
    throw new Error('最後に書き出した日の形式が不正です');
  }
  if (!Array.isArray(root.oshis) || !Array.isArray(root.purchases)) {
    throw new Error('バックアップの形式が正しくありません');
  }
  if (root.oshis.length > 500 || root.purchases.length > 5000) {
    throw new Error('記録の件数が多すぎます');
  }

  const ids = new Set<string>();
  const oshis = root.oshis.map((item) => parseOshi(item, ids));
  const oshiIds = new Set(oshis.map((oshi) => oshi.id));
  const purchases = root.purchases.map((item) => parsePurchase(item, ids, oshiIds));
  const anniversarySource = root.version === 1 ? [] : root.anniversaries;
  if (!Array.isArray(anniversarySource)) throw new Error('記念日の形式が不正です');
  if (anniversarySource.length > 1000) throw new Error('記念日の件数が多すぎます');
  const anniversaries = anniversarySource.map((item) => parseAnniversary(item, ids, oshiIds));
  let mainOshiId: string | null = null;
  if (root.version === BACKUP_VERSION && Object.prototype.hasOwnProperty.call(meta, 'mainOshiId')) {
    if (meta.mainOshiId !== null && typeof meta.mainOshiId !== 'string') {
      throw new Error('メイン推しの形式が不正です');
    }
    mainOshiId = meta.mainOshiId;
    if (mainOshiId && !oshiIds.has(mainOshiId)) mainOshiId = null;
  }

  return {
    version: BACKUP_VERSION,
    exportedAt: root.exportedAt,
    oshis,
    purchases,
    anniversaries,
    meta: { lastBackupAt: meta.lastBackupAt, mainOshiId },
  };
}

function parseAnniversary(value: unknown, ids: Set<string>, oshiIds: Set<string>): Anniversary {
  const row = expectObject(value, '記念日');
  const id = expectId(row.id, ids, '記念日');
  const oshiId = typeof row.oshiId === 'string' ? row.oshiId : '';
  if (!oshiIds.has(oshiId)) throw new Error('記念日の推しが見つかりません');
  if (typeof row.kind !== 'string' || !isAnniversaryKind(row.kind)) throw new Error('記念日の種類が不正です');
  const title = expectText(row.title, '記念日のタイトル', 60);
  if (typeof row.date !== 'string' || !isValidISODate(row.date)) throw new Error('記念日の日付が不正です');
  const repeatsYearly = asBoolean(row.repeatsYearly);
  if (repeatsYearly === null) throw new Error('毎年繰り返す設定が不正です');
  return {
    id,
    oshiId,
    kind: row.kind,
    title,
    date: row.date,
    repeatsYearly,
    shopUrl: row.shopUrl === undefined ? null : expectOptionalUrl(row.shopUrl),
    createdAt: expectText(row.createdAt, '作成日時', 40),
    updatedAt: expectText(row.updatedAt, '更新日時', 40),
  };
}

function parseOshi(value: unknown, ids: Set<string>): Oshi {
  const row = expectObject(value, '推し');
  const id = expectId(row.id, ids, '推し');
  const name = expectText(row.name, '推しの名前', 60);
  const color = normalizeHexColor(typeof row.color === 'string' ? row.color : '');
  if (!color) throw new Error('推しの色が不正です');
  const imagePath = expectOptionalPath(row.imagePath);
  if (!Array.isArray(row.shopLinks) || row.shopLinks.length > 20) {
    throw new Error('ショップリンクの形式が不正です');
  }
  const shopLinks = row.shopLinks.map((link) => {
    const item = expectObject(link, 'ショップリンク');
    const linkId = expectId(item.id, ids, 'ショップリンク');
    const label = expectText(item.label, 'ショップリンクの表示名', 40);
    const url = expectText(item.url, 'ショップリンクのURL', 2000);
    if (!isHttpUrl(url)) throw new Error('ショップリンクのURLは http か https にしてください');
    return { id: linkId, label, url };
  });
  return {
    id,
    name,
    color,
    imagePath,
    shopLinks,
    createdAt: expectText(row.createdAt, '作成日時', 40),
    updatedAt: expectText(row.updatedAt, '更新日時', 40),
  };
}

function parsePurchase(value: unknown, ids: Set<string>, oshiIds: Set<string>): Purchase {
  const row = expectObject(value, '購入記録');
  const id = expectId(row.id, ids, '購入記録');
  const oshiId = typeof row.oshiId === 'string' ? row.oshiId : '';
  if (!oshiIds.has(oshiId)) throw new Error('購入記録の推しが見つかりません');
  const productName = expectText(row.productName, '商品名', 80);
  if (!isIntegerInRange(row.amount, 0, 100_000_000)) throw new Error('金額が不正です');
  if (!isIntegerInRange(row.quantity, 1, 999)) throw new Error('個数が不正です');
  if (typeof row.purchasedAt !== 'string' || !isValidISODate(row.purchasedAt)) {
    throw new Error('購入日が不正です');
  }
  const opened = asBoolean(row.opened);
  if (opened === null) throw new Error('開封状況が不正です');
  const purchaseUrl = expectOptionalUrl(row.purchaseUrl);
  const memo = typeof row.memo === 'string' ? row.memo.slice(0, 1000) : null;
  if (memo === null) throw new Error('メモが不正です');
  if (!Array.isArray(row.photoPaths) || row.photoPaths.length > 3) {
    throw new Error('写真の形式が不正です');
  }
  const photoPaths = row.photoPaths.map((path) => {
    if (typeof path !== 'string') throw new Error('写真の形式が不正です');
    return assertImagePath(path);
  });
  return {
    id,
    oshiId,
    productName,
    amount: row.amount,
    quantity: row.quantity,
    purchasedAt: row.purchasedAt,
    opened,
    purchaseUrl,
    memo,
    photoPaths,
    createdAt: expectText(row.createdAt, '作成日時', 40),
    updatedAt: expectText(row.updatedAt, '更新日時', 40),
  };
}

function expectObject(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`${label}の形式が正しくありません`);
  }
  return value as Record<string, unknown>;
}

function expectId(value: unknown, ids: Set<string>, label: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 80 || /\s/.test(value)) {
    throw new Error(`${label}のIDが不正です`);
  }
  if (ids.has(value)) throw new Error('IDが重複しています');
  ids.add(value);
  return value;
}

function expectText(value: unknown, label: string, max: number): string {
  if (typeof value !== 'string') throw new Error(`${label}が不正です`);
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw new Error(`${label}が不正です`);
  return trimmed;
}

function expectOptionalPath(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== 'string') throw new Error('画像パスが不正です');
  return assertImagePath(value);
}

function expectOptionalUrl(value: unknown): string | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw new Error('購入ページURLが不正です');
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isHttpUrl(trimmed) || trimmed.length > 2000) throw new Error('購入ページURLが不正です');
  return trimmed;
}

function asBoolean(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (value === 0 || value === 1) return value === 1;
  return null;
}

function isIntegerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}
