import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { BackupData } from '../domain/backup';
import {
  deleteAnniversary,
  deleteEvent,
  deleteOshi,
  deletePurchase,
  getLastBackupAt,
  getMainOshiId,
  getMonthlyBudget,
  listAnniversaries,
  listEvents,
  listOshis,
  listPurchases,
  replaceAllData,
  saveAnniversary,
  saveEvent,
  saveOshi,
  savePurchase,
  setLastBackupAt,
  setMainOshiId,
  setMonthlyBudget,
  type AnniversarySaveInput,
  type EventSaveInput,
  type OshiSaveInput,
  type PurchaseSaveInput,
} from '../db/repository';
import { deleteAllImages, deletePath, writeBytes } from '../files/mediaStore';
import type { Anniversary, FanEvent, Oshi, Purchase } from '../domain/types';
import { errorMessage } from '../utils';

type StoreValue = {
  ready: boolean;
  error: string | null;
  oshis: Oshi[];
  purchases: Purchase[];
  anniversaries: Anniversary[];
  events: FanEvent[];
  mainOshiId: string | null;
  monthlyBudget: number | null;
  lastBackupAt: string | null;
  reload: () => Promise<void>;
  setMainOshi: (id: string | null) => Promise<void>;
  setMonthlyBudget: (amount: number | null) => Promise<void>;
  saveEvent: (input: EventSaveInput) => Promise<void>;
  removeEvent: (id: string) => Promise<void>;
  saveAnniversary: (input: AnniversarySaveInput) => Promise<void>;
  removeAnniversary: (id: string) => Promise<void>;
  saveOshi: (input: OshiSaveInput) => Promise<void>;
  removeOshi: (id: string) => Promise<void>;
  savePurchase: (input: PurchaseSaveInput) => Promise<void>;
  removePurchase: (id: string) => Promise<void>;
  markExported: (iso: string) => Promise<void>;
  restoreAll: (data: BackupData, files: Record<string, Uint8Array>) => Promise<void>;
};

const StoreContext = createContext<StoreValue | null>(null);

async function removeFiles(paths: string[]): Promise<void> {
  await Promise.all(paths.map((path) => deletePath(path).catch(() => undefined)));
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [oshis, setOshis] = useState<Oshi[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [anniversaries, setAnniversaries] = useState<Anniversary[]>([]);
  const [events, setEvents] = useState<FanEvent[]>([]);
  const [mainOshiId, setMainId] = useState<string | null>(null);
  const [monthlyBudget, setBudget] = useState<number | null>(null);
  const [lastBackupAt, setBackupAt] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedRef = useRef(false);

  const reload = useCallback(async () => {
    try {
      const [nextOshis, nextPurchases, nextAnniversaries, nextEvents, backupAt, nextMain, nextBudget] = await Promise.all([
        listOshis(),
        listPurchases(),
        listAnniversaries(),
        listEvents(),
        getLastBackupAt(),
        getMainOshiId(),
        getMonthlyBudget(),
      ]);
      setOshis(nextOshis);
      setPurchases(nextPurchases);
      setAnniversaries(nextAnniversaries);
      setEvents(nextEvents);
      setBackupAt(backupAt);
      setMainId(nextMain);
      setBudget(nextBudget);
      setError(null);
    } catch (err) {
      if (!loadedRef.current) setError(errorMessage(err));
      throw err;
    } finally {
      loadedRef.current = true;
      setReady(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the on-device database after mount
    void reload().catch(() => undefined);
  }, [reload]);

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      error,
      oshis,
      purchases,
      anniversaries,
      events,
      mainOshiId,
      monthlyBudget,
      lastBackupAt,
      reload,
      setMainOshi: async (id) => {
        await setMainOshiId(id);
        await reload();
      },
      setMonthlyBudget: async (amount) => {
        await setMonthlyBudget(amount);
        await reload();
      },
      saveEvent: async (input) => {
        await saveEvent(input);
        await reload();
      },
      removeEvent: async (id) => {
        const paths = await deleteEvent(id);
        await removeFiles(paths);
        await reload();
      },
      saveAnniversary: async (input) => {
        await saveAnniversary(input);
        await reload();
      },
      removeAnniversary: async (id) => {
        await deleteAnniversary(id);
        await reload();
      },
      saveOshi: async (input) => {
        await saveOshi(input);
        await reload();
      },
      removeOshi: async (id) => {
        const paths = await deleteOshi(id);
        await removeFiles(paths);
        await reload();
      },
      savePurchase: async (input) => {
        await savePurchase(input);
        await reload();
      },
      removePurchase: async (id) => {
        const paths = await deletePurchase(id);
        await removeFiles(paths);
        await reload();
      },
      markExported: async (iso) => {
        await setLastBackupAt(iso);
        await reload();
      },
      restoreAll: async (data, files) => {
        await replaceAllData(data);
        await deleteAllImages();
        for (const [path, bytes] of Object.entries(files)) {
          await writeBytes(path, bytes);
        }
        await reload();
      },
    }),
    [ready, error, oshis, purchases, anniversaries, events, mainOshiId, monthlyBudget, lastBackupAt, reload],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useMainOshi(): Oshi | null {
  const { oshis, mainOshiId } = useStore();
  return oshis.find((oshi) => oshi.id === mainOshiId) ?? oshis[0] ?? null;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('ストアが初期化されていません');
  return value;
}
