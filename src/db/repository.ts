import type { BackupData } from '../domain/backup';
import { createId } from '../domain/id';
import { isGoodsStatus, isPurchaseCategory, isTicketStatus, isTradeStatus } from '../domain/fan';
import type { Anniversary, AnniversaryKind, FanEvent, GoodsStatus, Oshi, Purchase, PurchaseCategory, ShopLink, TicketStatus, TradeStatus } from '../domain/types';
import { getDatabase } from './database';

export type OshiSaveInput = {
  id: string;
  name: string;
  color: string;
  imagePath: string | null;
  shopLinks: ShopLink[];
  startedOn: string | null;
};

export type PurchaseSaveInput = {
  id: string;
  oshiId: string;
  productName: string;
  amount: number;
  quantity: number;
  purchasedAt: string;
  opened: boolean;
  goodsStatus: GoodsStatus;
  tradeStatus: TradeStatus;
  tradeMemo: string;
  eventId: string | null;
  category: PurchaseCategory;
  purchaseUrl: string | null;
  memo: string;
  photoPaths: string[];
};

export type EventSaveInput = {
  id: string;
  oshiId: string;
  title: string;
  date: string;
  venue: string;
  ticketStatus: TicketStatus;
  seat: string;
  ticketUrl: string | null;
  memo: string;
  attendancePrompted: boolean;
  photoPaths: string[];
};

type OshiRow = {
  id: string;
  name: string;
  color: string;
  image_path: string | null;
  started_on: string | null;
  created_at: string;
  updated_at: string;
};

type ShopLinkRow = {
  id: string;
  oshi_id: string;
  label: string;
  url: string;
  sort_order: number;
};

type PurchaseRow = {
  id: string;
  oshi_id: string;
  product_name: string;
  amount: number;
  quantity: number;
  purchased_at: string;
  opened: number;
  goods_status: string | null;
  trade_status: string | null;
  trade_memo: string | null;
  event_id: string | null;
  category: string | null;
  purchase_url: string | null;
  memo: string;
  created_at: string;
  updated_at: string;
};

type PhotoRow = {
  id: string;
  purchase_id: string;
  path: string;
  sort_order: number;
};

export async function listOshis(): Promise<Oshi[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<OshiRow>('SELECT * FROM oshi ORDER BY created_at ASC');
  const links = await db.getAllAsync<ShopLinkRow>('SELECT * FROM shop_link ORDER BY sort_order ASC, id ASC');
  const byOshi = new Map<string, ShopLink[]>();
  for (const link of links) {
    const list = byOshi.get(link.oshi_id) ?? [];
    list.push({ id: link.id, label: link.label, url: link.url });
    byOshi.set(link.oshi_id, list);
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    color: row.color,
    imagePath: row.image_path,
    shopLinks: byOshi.get(row.id) ?? [],
    startedOn: row.started_on,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function listPurchases(): Promise<Purchase[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PurchaseRow>(
    'SELECT * FROM purchase ORDER BY purchased_at DESC, created_at DESC',
  );
  const photos = await db.getAllAsync<PhotoRow>(
    'SELECT * FROM purchase_photo ORDER BY sort_order ASC, id ASC',
  );
  const byPurchase = new Map<string, string[]>();
  for (const photo of photos) {
    const list = byPurchase.get(photo.purchase_id) ?? [];
    list.push(photo.path);
    byPurchase.set(photo.purchase_id, list);
  }
  return rows.map((row) => ({
    id: row.id,
    oshiId: row.oshi_id,
    productName: row.product_name,
    amount: row.amount,
    quantity: row.quantity,
    purchasedAt: row.purchased_at,
    opened: (row.goods_status ?? (row.opened === 1 ? 'opened' : 'unopened')) === 'opened',
    goodsStatus: isGoodsStatus(row.goods_status ?? '') ? (row.goods_status as GoodsStatus) : row.opened === 1 ? 'opened' : 'unopened',
    tradeStatus: isTradeStatus(row.trade_status ?? '') ? (row.trade_status as TradeStatus) : 'none',
    tradeMemo: row.trade_memo ?? '',
    eventId: row.event_id,
    category: isPurchaseCategory(row.category ?? '') ? (row.category as PurchaseCategory) : 'goods',
    purchaseUrl: row.purchase_url,
    memo: row.memo,
    photoPaths: byPurchase.get(row.id) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function getLastBackupAt(): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM app_meta WHERE key = ?',
    'last_backup_at',
  );
  return row?.value ?? null;
}

export async function getMainOshiId(): Promise<string | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM app_meta WHERE key = ?',
    'main_oshi_id',
  );
  return row?.value ?? null;
}

export async function setMainOshiId(id: string | null): Promise<void> {
  const db = await getDatabase();
  if (!id) {
    await db.runAsync('DELETE FROM app_meta WHERE key = ?', 'main_oshi_id');
    return;
  }
  await db.runAsync(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    'main_oshi_id',
    id,
  );
}

export type AnniversarySaveInput = {
  id: string;
  oshiId: string;
  kind: AnniversaryKind;
  title: string;
  date: string;
  repeatsYearly: boolean;
  shopUrl: string | null;
};

export async function listAnniversaries(): Promise<Anniversary[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    oshi_id: string;
    kind: AnniversaryKind;
    title: string;
    date: string;
    repeats_yearly: number;
    shop_url: string | null;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM anniversary ORDER BY date ASC, title ASC');
  return rows.map((row) => ({
    id: row.id,
    oshiId: row.oshi_id,
    kind: row.kind,
    title: row.title,
    date: row.date,
    repeatsYearly: row.repeats_yearly === 1,
    shopUrl: row.shop_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function saveAnniversary(input: AnniversarySaveInput): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ created_at: string }>(
    'SELECT created_at FROM anniversary WHERE id = ?',
    input.id,
  );
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO anniversary (id, oshi_id, kind, title, date, repeats_yearly, shop_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       oshi_id = excluded.oshi_id,
       kind = excluded.kind,
       title = excluded.title,
       date = excluded.date,
       repeats_yearly = excluded.repeats_yearly,
       shop_url = excluded.shop_url,
       updated_at = excluded.updated_at`,
    input.id,
    input.oshiId,
    input.kind,
    input.title,
    input.date,
    input.repeatsYearly ? 1 : 0,
    input.shopUrl,
    existing?.created_at ?? now,
    now,
  );
}

export async function deleteAnniversary(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM anniversary WHERE id = ?', id);
}

export async function setLastBackupAt(iso: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    'last_backup_at',
    iso,
  );
}

export async function saveOshi(input: OshiSaveInput): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ created_at: string }>(
    'SELECT created_at FROM oshi WHERE id = ?',
    input.id,
  );
  const now = new Date().toISOString();
  const createdAt = existing?.created_at ?? now;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO oshi (id, name, color, image_path, started_on, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         color = excluded.color,
         image_path = excluded.image_path,
         started_on = excluded.started_on,
         updated_at = excluded.updated_at`,
      input.id,
      input.name,
      input.color,
      input.imagePath,
      input.startedOn,
      createdAt,
      now,
    );
    await db.runAsync('DELETE FROM shop_link WHERE oshi_id = ?', input.id);
    for (let index = 0; index < input.shopLinks.length; index += 1) {
      const link = input.shopLinks[index];
      await db.runAsync(
        'INSERT INTO shop_link (id, oshi_id, label, url, sort_order) VALUES (?, ?, ?, ?, ?)',
        link.id,
        input.id,
        link.label,
        link.url,
        index,
      );
    }
  });
}

export async function savePurchase(input: PurchaseSaveInput): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ created_at: string }>(
    'SELECT created_at FROM purchase WHERE id = ?',
    input.id,
  );
  const now = new Date().toISOString();
  const createdAt = existing?.created_at ?? now;
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO purchase (
         id, oshi_id, product_name, amount, quantity, purchased_at, opened, goods_status, trade_status,
         trade_memo, event_id, category, purchase_url, memo, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         oshi_id = excluded.oshi_id,
         product_name = excluded.product_name,
         amount = excluded.amount,
         quantity = excluded.quantity,
         purchased_at = excluded.purchased_at,
         opened = excluded.opened,
         goods_status = excluded.goods_status,
         trade_status = excluded.trade_status,
         trade_memo = excluded.trade_memo,
         event_id = excluded.event_id,
         category = excluded.category,
         purchase_url = excluded.purchase_url,
         memo = excluded.memo,
         updated_at = excluded.updated_at`,
      input.id,
      input.oshiId,
      input.productName,
      input.amount,
      input.quantity,
      input.purchasedAt,
      input.goodsStatus === 'opened' ? 1 : 0,
      input.goodsStatus,
      input.tradeStatus,
      input.tradeMemo,
      input.eventId,
      input.category,
      input.purchaseUrl,
      input.memo,
      createdAt,
      now,
    );
    await db.runAsync('DELETE FROM purchase_photo WHERE purchase_id = ?', input.id);
    for (let index = 0; index < input.photoPaths.length; index += 1) {
      await db.runAsync(
        'INSERT INTO purchase_photo (id, purchase_id, path, sort_order) VALUES (?, ?, ?, ?)',
        createId(),
        input.id,
        input.photoPaths[index],
        index,
      );
    }
  });
}

export async function deleteOshi(id: string): Promise<string[]> {
  const db = await getDatabase();
  const oshi = await db.getFirstAsync<{ image_path: string | null }>(
    'SELECT image_path FROM oshi WHERE id = ?',
    id,
  );
  const photos = await db.getAllAsync<{ path: string }>(
    `SELECT purchase_photo.path AS path
     FROM purchase_photo
     INNER JOIN purchase ON purchase.id = purchase_photo.purchase_id
     WHERE purchase.oshi_id = ?`,
    id,
  );
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `DELETE FROM purchase_photo
       WHERE purchase_id IN (SELECT id FROM purchase WHERE oshi_id = ?)`,
      id,
    );
    await db.runAsync('DELETE FROM purchase WHERE oshi_id = ?', id);
    await db.runAsync('DELETE FROM shop_link WHERE oshi_id = ?', id);
    await db.runAsync(
      `DELETE FROM event_photo WHERE event_id IN (SELECT id FROM event WHERE oshi_id = ?)`,
      id,
    );
    await db.runAsync('DELETE FROM event WHERE oshi_id = ?', id);
    await db.runAsync('DELETE FROM anniversary WHERE oshi_id = ?', id);
    await db.runAsync('DELETE FROM app_meta WHERE key = ? AND value = ?', 'main_oshi_id', id);
    await db.runAsync('DELETE FROM oshi WHERE id = ?', id);
  });
  const paths = photos.map((photo) => photo.path);
  if (oshi?.image_path) paths.push(oshi.image_path);
  return paths;
}

export async function deletePurchase(id: string): Promise<string[]> {
  const db = await getDatabase();
  const photos = await db.getAllAsync<{ path: string }>(
    'SELECT path FROM purchase_photo WHERE purchase_id = ?',
    id,
  );
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM purchase_photo WHERE purchase_id = ?', id);
    await db.runAsync('DELETE FROM purchase WHERE id = ?', id);
  });
  return photos.map((photo) => photo.path);
}

export async function replaceAllData(data: BackupData): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.execAsync(
      'DELETE FROM event_photo; DELETE FROM event; DELETE FROM anniversary; DELETE FROM purchase_photo; DELETE FROM purchase; DELETE FROM shop_link; DELETE FROM oshi; DELETE FROM app_meta;',
    );
    for (const oshi of data.oshis) {
      await db.runAsync(
        'INSERT INTO oshi (id, name, color, image_path, started_on, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        oshi.id,
        oshi.name,
        oshi.color,
        oshi.imagePath,
        oshi.startedOn,
        oshi.createdAt,
        oshi.updatedAt,
      );
      for (let index = 0; index < oshi.shopLinks.length; index += 1) {
        const link = oshi.shopLinks[index];
        await db.runAsync(
          'INSERT INTO shop_link (id, oshi_id, label, url, sort_order) VALUES (?, ?, ?, ?, ?)',
          link.id,
          oshi.id,
          link.label,
          link.url,
          index,
        );
      }
    }
    for (const purchase of data.purchases) {
      await db.runAsync(
        `INSERT INTO purchase (
           id, oshi_id, product_name, amount, quantity, purchased_at, opened, goods_status, trade_status,
           trade_memo, event_id, category, purchase_url, memo, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        purchase.id,
        purchase.oshiId,
        purchase.productName,
        purchase.amount,
        purchase.quantity,
        purchase.purchasedAt,
        purchase.goodsStatus === 'opened' ? 1 : 0,
        purchase.goodsStatus,
        purchase.tradeStatus,
        purchase.tradeMemo,
        purchase.eventId,
        purchase.category,
        purchase.purchaseUrl,
        purchase.memo,
        purchase.createdAt,
        purchase.updatedAt,
      );
      for (let index = 0; index < purchase.photoPaths.length; index += 1) {
        await db.runAsync(
          'INSERT INTO purchase_photo (id, purchase_id, path, sort_order) VALUES (?, ?, ?, ?)',
          createId(),
          purchase.id,
          purchase.photoPaths[index],
          index,
        );
      }
    }
    for (const anniversary of data.anniversaries) {
      await db.runAsync(
        `INSERT INTO anniversary (id, oshi_id, kind, title, date, repeats_yearly, shop_url, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        anniversary.id,
        anniversary.oshiId,
        anniversary.kind,
        anniversary.title,
        anniversary.date,
        anniversary.repeatsYearly ? 1 : 0,
        anniversary.shopUrl,
        anniversary.createdAt,
        anniversary.updatedAt,
      );
    }
    if (data.meta.lastBackupAt) {
      await db.runAsync('INSERT INTO app_meta (key, value) VALUES (?, ?)', 'last_backup_at', data.meta.lastBackupAt);
    }
    for (const event of data.events) {
      await db.runAsync(
        `INSERT INTO event (
           id, oshi_id, title, date, venue, ticket_status, seat, ticket_url, memo, attendance_prompted, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        event.id,
        event.oshiId,
        event.title,
        event.date,
        event.venue,
        event.ticketStatus,
        event.seat,
        event.ticketUrl,
        event.memo,
        event.attendancePrompted ? 1 : 0,
        event.createdAt,
        event.updatedAt,
      );
      for (let index = 0; index < event.photoPaths.length; index += 1) {
        await db.runAsync(
          'INSERT INTO event_photo (id, event_id, path, sort_order) VALUES (?, ?, ?, ?)',
          createId(),
          event.id,
          event.photoPaths[index],
          index,
        );
      }
    }
    if (data.meta.mainOshiId) {
      await db.runAsync('INSERT INTO app_meta (key, value) VALUES (?, ?)', 'main_oshi_id', data.meta.mainOshiId);
    }
    if (data.meta.monthlyBudget !== null) {
      await db.runAsync('INSERT INTO app_meta (key, value) VALUES (?, ?)', 'monthly_budget', String(data.meta.monthlyBudget));
    }
  });
}

export async function getMonthlyBudget(): Promise<number | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string | null }>('SELECT value FROM app_meta WHERE key = ?', 'monthly_budget');
  if (!row?.value) return null;
  const value = Number(row.value);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export async function setMonthlyBudget(amount: number | null): Promise<void> {
  const db = await getDatabase();
  if (amount === null) {
    await db.runAsync('DELETE FROM app_meta WHERE key = ?', 'monthly_budget');
    return;
  }
  await db.runAsync(
    `INSERT INTO app_meta (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    'monthly_budget',
    String(amount),
  );
}

export async function listEvents(): Promise<FanEvent[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{
    id: string;
    oshi_id: string;
    title: string;
    date: string;
    venue: string;
    ticket_status: TicketStatus;
    seat: string;
    ticket_url: string | null;
    memo: string;
    attendance_prompted: number;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM event ORDER BY date ASC, created_at ASC');
  const photos = await db.getAllAsync<{ event_id: string; path: string }>(
    'SELECT event_id, path FROM event_photo ORDER BY sort_order ASC, id ASC',
  );
  const byEvent = new Map<string, string[]>();
  for (const photo of photos) {
    const list = byEvent.get(photo.event_id) ?? [];
    list.push(photo.path);
    byEvent.set(photo.event_id, list);
  }
  return rows.map((row) => ({
    id: row.id,
    oshiId: row.oshi_id,
    title: row.title,
    date: row.date,
    venue: row.venue,
    ticketStatus: isTicketStatus(row.ticket_status) ? row.ticket_status : 'none',
    seat: row.seat,
    ticketUrl: row.ticket_url,
    memo: row.memo,
    attendancePrompted: row.attendance_prompted === 1,
    photoPaths: byEvent.get(row.id) ?? [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function saveEvent(input: EventSaveInput): Promise<void> {
  const db = await getDatabase();
  const existing = await db.getFirstAsync<{ created_at: string }>('SELECT created_at FROM event WHERE id = ?', input.id);
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO event (
         id, oshi_id, title, date, venue, ticket_status, seat, ticket_url, memo, attendance_prompted, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         oshi_id = excluded.oshi_id,
         title = excluded.title,
         date = excluded.date,
         venue = excluded.venue,
         ticket_status = excluded.ticket_status,
         seat = excluded.seat,
         ticket_url = excluded.ticket_url,
         memo = excluded.memo,
         attendance_prompted = excluded.attendance_prompted,
         updated_at = excluded.updated_at`,
      input.id,
      input.oshiId,
      input.title,
      input.date,
      input.venue,
      input.ticketStatus,
      input.seat,
      input.ticketUrl,
      input.memo,
      input.attendancePrompted ? 1 : 0,
      existing?.created_at ?? now,
      now,
    );
    await db.runAsync('DELETE FROM event_photo WHERE event_id = ?', input.id);
    for (let index = 0; index < input.photoPaths.length; index += 1) {
      await db.runAsync(
        'INSERT INTO event_photo (id, event_id, path, sort_order) VALUES (?, ?, ?, ?)',
        createId(),
        input.id,
        input.photoPaths[index],
        index,
      );
    }
  });
}

export async function deleteEvent(id: string): Promise<string[]> {
  const db = await getDatabase();
  const photos = await db.getAllAsync<{ path: string }>('SELECT path FROM event_photo WHERE event_id = ?', id);
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE purchase SET event_id = NULL WHERE event_id = ?', id);
    await db.runAsync('DELETE FROM event_photo WHERE event_id = ?', id);
    await db.runAsync('DELETE FROM event WHERE id = ?', id);
  });
  return photos.map((photo) => photo.path);
}
