import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export async function shareBytes(filename: string, bytes: Uint8Array, mimeType: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') throw new Error('この環境ではダウンロードできません');
    const url = URL.createObjectURL(new Blob([toArrayBuffer(bytes)], { type: mimeType }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, filename);
  if (file.exists) file.delete();
  file.create({ intermediates: true });
  await file.write(bytes);
  const available = await Sharing.isAvailableAsync();
  if (!available) throw new Error('この端末では共有シートを開けません');
  await Sharing.shareAsync(file.uri, {
    mimeType,
    dialogTitle: filename,
    UTI: mimeType === 'text/csv' ? 'public.comma-separated-values-text' : 'public.zip-archive',
  });
}

export async function pickZipBytes(): Promise<Uint8Array | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  if (Platform.OS === 'web') {
    if (asset.file) return new Uint8Array(await asset.file.arrayBuffer());
    const response = await fetch(asset.uri);
    if (!response.ok) throw new Error('ファイルを読み取れませんでした');
    return new Uint8Array(await response.arrayBuffer());
  }
  const file = new File(asset.uri);
  return file.bytes();
}
