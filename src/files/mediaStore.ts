import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import { assertImagePath } from '../domain/paths';

const DB_NAME = 'oshikatsu-media';
const STORE = 'files';

type Listener = () => void;
const listeners = new Set<Listener>();
const objectUrls = new Map<string, string>();

export function subscribeMedia(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function emitMedia(): void {
  for (const listener of listeners) listener();
}

function forgetUrl(path: string): void {
  const url = objectUrls.get(path);
  if (!url) return;
  URL.revokeObjectURL(url);
  objectUrls.delete(path);
}

function nativeFile(relativePath: string): File {
  const parts = relativePath.split('/').filter(Boolean);
  return new File(Paths.document, ...parts);
}

function ensureParent(file: File): void {
  const parent = file.parentDirectory;
  if (!parent.exists) parent.create({ intermediates: true, idempotent: true });
}

function openWebDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('画像ストレージを開けませんでした'));
  });
}

function webGet(key: string): Promise<Uint8Array | undefined> {
  return openWebDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(key);
        request.onsuccess = () => resolve(request.result as Uint8Array | undefined);
        request.onerror = () => reject(request.error);
      }),
  );
}

function webSet(key: string, value: Uint8Array): Promise<void> {
  const copy = new Uint8Array(value.byteLength);
  copy.set(value);
  return openWebDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(copy, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

function webDelete(key: string): Promise<void> {
  return openWebDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

function webClear(): Promise<void> {
  return openWebDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      }),
  );
}

export async function writeBytes(relativePath: string, bytes: Uint8Array): Promise<void> {
  const safe = assertImagePath(relativePath);
  if (Platform.OS === 'web') {
    await webSet(safe, bytes);
    forgetUrl(safe);
    emitMedia();
    return;
  }
  const file = nativeFile(safe);
  ensureParent(file);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  emitMedia();
}

export async function readBytes(relativePath: string): Promise<Uint8Array | null> {
  const safe = assertImagePath(relativePath);
  if (Platform.OS === 'web') {
    const bytes = await webGet(safe);
    return bytes ?? null;
  }
  const file = nativeFile(safe);
  if (!file.exists) return null;
  return file.bytes();
}

export async function deletePath(relativePath: string): Promise<void> {
  const safe = assertImagePath(relativePath);
  if (Platform.OS === 'web') {
    await webDelete(safe);
    forgetUrl(safe);
    emitMedia();
    return;
  }
  const file = nativeFile(safe);
  if (file.exists) file.delete();
  emitMedia();
}

export async function deleteAllImages(): Promise<void> {
  if (Platform.OS === 'web') {
    for (const path of objectUrls.keys()) forgetUrl(path);
    await webClear();
    emitMedia();
    return;
  }
  const directory = new Directory(Paths.document, 'images');
  if (directory.exists) directory.delete();
  emitMedia();
}

export async function resolveDisplayUri(relativePath: string): Promise<string | null> {
  const safe = assertImagePath(relativePath);
  if (Platform.OS === 'web') {
    const cached = objectUrls.get(safe);
    if (cached) return cached;
    const bytes = await webGet(safe);
    if (!bytes) return null;
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const url = URL.createObjectURL(new Blob([copy], { type: 'image/jpeg' }));
    objectUrls.set(safe, url);
    return url;
  }
  const file = nativeFile(safe);
  return file.exists ? file.uri : null;
}

/** Copies a compressed temp file into the document directory. Web keeps the bytes in IndexedDB. */
export async function persistCompressed(tempUri: string, relativePath: string): Promise<void> {
  const safe = assertImagePath(relativePath);
  if (Platform.OS === 'web') {
    const response = await fetch(tempUri);
    if (!response.ok) throw new Error('写真を保存できませんでした');
    const bytes = new Uint8Array(await response.arrayBuffer());
    await writeBytes(safe, bytes);
    if (tempUri.startsWith('blob:')) URL.revokeObjectURL(tempUri);
    return;
  }
  const dest = nativeFile(safe);
  ensureParent(dest);
  if (dest.exists) dest.delete();
  const source = new File(tempUri);
  await source.copy(dest);
  emitMedia();
}
