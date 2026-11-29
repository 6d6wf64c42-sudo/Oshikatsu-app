import { GOODS_STATUS_LABEL } from './fan';
import type { Oshi, Purchase } from './types';

function escapeCsv(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toSpendingCsv(purchases: Purchase[], oshis: Oshi[]): string {
  const names = new Map(oshis.map((oshi) => [oshi.id, oshi.name]));
  const header = ['購入日', '推し', '商品名', '金額', '個数', '開封状況', '購入ページURL', 'メモ'];
  const rows = [...purchases].sort(
    (a, b) => b.purchasedAt.localeCompare(a.purchasedAt) || b.createdAt.localeCompare(a.createdAt),
  );
  const lines = [
    header,
    ...rows.map((purchase) => [
      purchase.purchasedAt,
      names.get(purchase.oshiId) ?? '',
      purchase.productName,
      String(purchase.amount),
      String(purchase.quantity),
      GOODS_STATUS_LABEL[purchase.goodsStatus] ?? (purchase.opened ? '開封済み' : '未開封'),
      purchase.purchaseUrl ?? '',
      purchase.memo,
    ]),
  ];
  const body = lines.map((row) => row.map(escapeCsv).join(',')).join('\r\n');
  return `\uFEFF${body}\r\n`;
}
