import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { isHttpUrl } from '../domain/url';

export async function openExternalUrl(url: string): Promise<void> {
  const target = url.trim();
  if (!isHttpUrl(target)) throw new Error('http または https のURLだけ開けます');
  if (Platform.OS === 'web') {
    if (typeof window === 'undefined') throw new Error('ブラウザでページを開けませんでした');
    const opened = window.open(target, '_blank', 'noopener,noreferrer');
    if (!opened) throw new Error('ブラウザでページを開けませんでした。ポップアップを許可してください。');
    return;
  }
  await WebBrowser.openBrowserAsync(target);
}
