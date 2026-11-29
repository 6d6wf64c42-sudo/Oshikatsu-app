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
  createdAt: string;
  updatedAt: string;
};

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
  purchaseUrl: string | null;
  memo: string;
  photoPaths: string[];
  createdAt: string;
  updatedAt: string;
};
