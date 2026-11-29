import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import type { BackupData } from '../domain/backup';
import {
  deleteOshi,
  deletePurchase,
  getLastBackupAt,
  listOshis,
  listPurchases,
  replaceAllData,
  saveOshi,
  savePurchase,
  setLastBackupAt,
  type OshiSaveInput,
  type PurchaseSaveInput,
} from '../db/repository';
import { deleteAllImages, deletePath, writeBytes } from '../files/mediaStore';
import type { Oshi, Purchase } from '../domain/types';
import { errorMessage } from '../utils';

type StoreValue = {
  ready: boolean;
  error: string | null;
  oshis: Oshi[];
  purchases: Purchase[];
  lastBackupAt: string | null;
  reload: () => Promise<void>;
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
  const [lastBackupAt, setBackupAt] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedRef = useRef(false);

  const reload = useCallback(async () => {
    try {
      const [nextOshis, nextPurchases, backupAt] = await Promise.all([
        listOshis(),
        listPurchases(),
        getLastBackupAt(),
      ]);
      setOshis(nextOshis);
      setPurchases(nextPurchases);
      setBackupAt(backupAt);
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
      lastBackupAt,
      reload,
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
    [ready, error, oshis, purchases, lastBackupAt, reload],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('ストアが初期化されていません');
  return value;
}
