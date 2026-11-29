import type { GoodsStatus, Purchase } from './types';

export type ShelfCard = {
  key: string;
  oshiId: string;
  productName: string;
  quantity: number;
  unopenedCount: number;
  hasUnopened: boolean;
  reserved: boolean;
  awaitingPayment: boolean;
  tradable: boolean;
  photoPath: string | null;
  latestPurchaseId: string;
};

export type Shelf = {
  oshiId: string;
  cards: ShelfCard[];
  totalQuantity: number;
};

function ownedStatus(purchase: Purchase): GoodsStatus | null {
  const status = purchase.goodsStatus ?? (purchase.opened ? 'opened' : 'unopened');
  return status === 'wanted' ? null : status;
}

function productKey(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ja');
}

export function buildShelves(purchases: Purchase[]): Shelf[] {
  const byOshi = new Map<string, Map<string, ShelfCard>>();
  const ordered = [...purchases].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  for (const purchase of ordered) {
    const status = ownedStatus(purchase);
    if (!status) continue;
    const name = purchase.productName.trim().replace(/\s+/g, ' ');
    const key = productKey(name);
    if (!key) continue;
    const cards = byOshi.get(purchase.oshiId) ?? new Map<string, ShelfCard>();
    const existing = cards.get(key);
    if (!existing) {
      cards.set(key, {
        key: `${purchase.oshiId}:${key}`,
        oshiId: purchase.oshiId,
        productName: name,
        quantity: purchase.quantity,
        unopenedCount: status === 'unopened' ? purchase.quantity : 0,
        hasUnopened: status === 'unopened',
        reserved: status === 'reserved',
        awaitingPayment: status === 'awaiting_payment',
        tradable: purchase.tradeStatus === 'tradable',
        photoPath: purchase.photoPaths[0] ?? null,
        latestPurchaseId: purchase.id,
      });
    } else {
      existing.quantity += purchase.quantity;
      if (status === 'unopened') {
        existing.unopenedCount += purchase.quantity;
        existing.hasUnopened = true;
      }
      if (status === 'reserved') existing.reserved = true;
      if (status === 'awaiting_payment') existing.awaitingPayment = true;
      if (purchase.tradeStatus === 'tradable') existing.tradable = true;
      if (!existing.photoPath && purchase.photoPaths[0]) existing.photoPath = purchase.photoPaths[0];
    }
    byOshi.set(purchase.oshiId, cards);
  }

  return [...byOshi.entries()].map(([oshiId, cards]) => {
    const list = [...cards.values()].sort(
      (a, b) => b.quantity - a.quantity || a.productName.localeCompare(b.productName, 'ja'),
    );
    return {
      oshiId,
      cards: list,
      totalQuantity: list.reduce((sum, card) => sum + card.quantity, 0),
    };
  });
}

export function shelfForOshi(shelves: Shelf[], oshiId: string): Shelf | null {
  return shelves.find((shelf) => shelf.oshiId === oshiId) ?? null;
}
