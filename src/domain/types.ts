export type ShopLink = {
  id: string;
  label: string;
  url: string;
};

export type Oshi = {
  id: string;
  name: string;
  color: string;
  imagePath: string | null;
  shopLinks: ShopLink[];
  startedOn: string | null;
  createdAt: string;
  updatedAt: string;
};

export type GoodsStatus = 'wanted' | 'reserved' | 'awaiting_payment' | 'unopened' | 'opened';
export type TradeStatus = 'none' | 'tradable' | 'trading' | 'transferred';
export type PurchaseCategory = 'goods' | 'ticket' | 'travel' | 'other';
export type TicketStatus = 'none' | 'applying' | 'won' | 'lost' | 'paid' | 'attended' | 'cancelled';

export type AnniversaryKind = 'birthday' | 'debut' | 'release' | 'event';

export type Anniversary = {
  id: string;
  oshiId: string;
  kind: AnniversaryKind;
  title: string;
  date: string;
  repeatsYearly: boolean;
  shopUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Purchase = {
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
  createdAt: string;
  updatedAt: string;
};

export type FanEvent = {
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
  createdAt: string;
  updatedAt: string;
};
