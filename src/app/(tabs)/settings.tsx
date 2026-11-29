import { strToU8 } from 'fflate';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useDialog } from '../../components/dialogs';
import { Card, PrimaryButton, Screen, SecondaryButton, T } from '../../components/ui';
import { collectImagePaths, createBackupData, deserializeBackup, serializeBackup } from '../../domain/backup';
import { toSpendingCsv } from '../../domain/csv';
import { formatDateTime, todayISODate } from '../../domain/dates';
import { readBytes } from '../../files/mediaStore';
import { pickZipBytes, shareBytes } from '../../files/share';
import { useStore } from '../../store/Store';
import { colors } from '../../theme';
import { errorMessage } from '../../utils';

export default function SettingsScreen() {
  const { oshis, purchases, anniversaries, events, mainOshiId, monthlyBudget, lastBackupAt, markExported, restoreAll } = useStore();
  const dialog = useDialog();
  const [busy, setBusy] = useState<null | 'export' | 'restore' | 'csv'>(null);

  async function onExport() {
    setBusy('export');
    try {
      const exportedAt = new Date().toISOString();
      const files: Record<string, Uint8Array> = {};
      for (const path of collectImagePaths(oshis, purchases, events)) {
        const bytes = await readBytes(path);
        if (bytes) files[path] = bytes;
      }
      const data = createBackupData({
        oshis,
        purchases,
        anniversaries,
        events,
        mainOshiId,
        monthlyBudget,
        lastBackupAt: exportedAt,
        exportedAt,
      });
      const zip = serializeBackup(data, files);
      await shareBytes(`oshikatsu-backup-${todayISODate()}.zip`, zip, 'application/zip');
      await markExported(exportedAt);
      await dialog.alert({
        title: '書き出しました',
        message:
          Platform.OS === 'web'
            ? 'ダウンロードを開始しました。'
            : '共有シートから、ファイルアプリなどに保存してください。',
      });
    } catch (error) {
      await dialog.alert({ title: '書き出せませんでした', message: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  async function onRestore() {
    try {
      const bytes = await pickZipBytes();
      if (!bytes) return;
      const restored = deserializeBackup(bytes);
      const ok = await dialog.confirm({
        title: '上書きして復元しますか？',
        message: 'いまの推し、購入記録、写真はすべて削除され、選んだバックアップの内容に置き換わります。',
        confirmLabel: '上書きして復元',
        cancelLabel: 'やめる',
        destructive: true,
      });
      if (!ok) return;
      setBusy('restore');
      await restoreAll(restored.data, restored.files);
      await dialog.alert({ title: '復元しました', message: 'バックアップの内容に置き換わりました。' });
    } catch (error) {
      await dialog.alert({ title: '復元できませんでした', message: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  async function onCsv() {
    if (purchases.length === 0) {
      await dialog.alert({ title: '書き出す記録がありません' });
      return;
    }
    setBusy('csv');
    try {
      const csv = toSpendingCsv(purchases, oshis);
      await shareBytes(`oshikatsu-spending-${todayISODate()}.csv`, strToU8(csv), 'text/csv');
      await dialog.alert({
        title: 'CSVを書き出しました',
        message: Platform.OS === 'web' ? 'ダウンロードを開始しました。' : '共有シートから保存してください。',
      });
    } catch (error) {
      await dialog.alert({ title: '書き出せませんでした', message: errorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen insetTop>
      <T weight="display" style={styles.title}>
        設定
      </T>
      <Card style={styles.card}>
        <T weight="display" style={styles.cardTitle}>
          バックアップ
        </T>
        <T style={styles.body}>
          写真を含むZIP（data.json と images/）を書き出します。記念日とメイン推しも入ります。復元すると、この端末の記録はすべて上書きされます。
        </T>
        <PrimaryButton label="バックアップを書き出す" onPress={onExport} busy={busy === 'export'} disabled={busy !== null} />
        <SecondaryButton label="バックアップから復元" onPress={onRestore} disabled={busy !== null} />
        <T style={styles.meta}>
          最後にバックアップを書き出した日：{lastBackupAt ? formatDateTime(lastBackupAt) : 'まだ書き出していません'}
        </T>
      </Card>
      <Card style={styles.card}>
        <T weight="display" style={styles.cardTitle}>
          支出CSV
        </T>
        <T style={styles.body}>購入日、推し、商品名、金額、個数、開封状況、URL、メモを書き出します。</T>
        <SecondaryButton label="支出CSVを書き出す" onPress={onCsv} disabled={busy !== null} />
      </Card>
      <Card>
        <T weight="display" style={styles.cardTitle}>
          このアプリについて
        </T>
        <T style={styles.body}>
          推し帳は、この端末の中だけに記録を保存します。アカウントもサーバーもありません。機種変更の前にバックアップを書き出してください。
        </T>
        <View style={styles.stats}>
          <T style={styles.meta}>推し {oshis.length}人</T>
          <T style={styles.meta}>記録 {purchases.length}件</T>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, marginBottom: 16 },
  card: { gap: 12, marginBottom: 14 },
  cardTitle: { fontSize: 20 },
  body: { color: colors.muted, lineHeight: 22 },
  meta: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 16 },
});
