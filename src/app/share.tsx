import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { useDialog } from '../components/dialogs';
import { LocalImage, PrimaryButton, Screen, T } from '../components/ui';
import { currentYearMonth, formatMonthTitle, todayISODate } from '../domain/dates';
import { attendanceCount, collectionPoints, daysAsFan } from '../domain/fan';
import { formatYen, monthSummary, spendClass } from '../domain/money';
import { shareBytes } from '../files/share';
import { useStore } from '../store/Store';
import { colors } from '../theme';
import { errorMessage, singleParam } from '../utils';

export default function ShareCardScreen() {
  const params = useLocalSearchParams<{ kind?: string | string[]; oshiId?: string | string[] }>();
  const kind = singleParam(params.kind) === 'oshi' ? 'oshi' : 'month';
  const oshiId = singleParam(params.oshiId);
  const { oshis, purchases, events, mainOshiId } = useStore();
  const dialog = useDialog();
  const cardRef = useRef<View>(null);
  const [showAmount, setShowAmount] = useState(false);
  const [saving, setSaving] = useState(false);
  const { year, month } = currentYearMonth();
  const today = todayISODate();
  const main = oshis.find((oshi) => oshi.id === (kind === 'oshi' ? oshiId : mainOshiId)) ?? oshis[0];
  const scopedPurchases = purchases.filter((item) => !main || item.oshiId === main.id);
  const monthPurchases = scopedPurchases.filter((item) => item.purchasedAt.startsWith(`${year}-${String(month).padStart(2, '0')}`) && spendClass(item) !== 'excluded');
  const points = kind === 'month' ? monthPurchases.reduce((sum, item) => sum + item.quantity, 0) : collectionPoints(scopedPurchases);
  const attended = attendanceCount(events, main?.id);
  const days = main ? daysAsFan(main.startedOn, today) : null;
  const amount = kind === 'month' ? monthSummary(scopedPurchases, year, month).total : scopedPurchases.filter((item) => spendClass(item) === 'confirmed').reduce((sum, item) => sum + item.amount, 0);

  async function save() {
    if (!cardRef.current) return;
    setSaving(true);
    try {
      const base64 = await captureRef(cardRef as never, { format: 'png', result: 'base64', width: 1080, height: 1350 });
      const binary = globalThis.atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
      await shareBytes(`oshikatsu-card-${todayISODate()}.png`, bytes, 'image/png');
      await dialog.alert({ title: 'カードを書き出しました', message: '共有シートまたはダウンロードから保存できます。' });
    } catch (error) {
      await dialog.alert({ title: '画像を作れませんでした', message: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'シェア画像' }} />
      <Screen>
        <View ref={cardRef as never} collapsable={false} style={[styles.card, { backgroundColor: main?.color ?? colors.accent }]}>
          <T weight="medium" style={styles.kicker}>{kind === 'month' ? formatMonthTitle(year, month) : 'この推し'}</T>
          <T weight="display" style={styles.name}>{main?.name ?? '推し'}</T>
          {main?.imagePath ? <LocalImage path={main.imagePath} style={styles.photo} label={main.name} /> : null}
          <View style={styles.stats}>
            {kind === 'oshi' && days !== null ? <Stat label="推して" value={`${days}日`} /> : null}
            <Stat label="参戦" value={`${attended}回`} />
            <Stat label={kind === 'month' ? '今月のグッズ' : 'コレクション'} value={`${points}点`} />
            {showAmount ? <Stat label={kind === 'month' ? '今月' : '累計'} value={formatYen(amount)} /> : null}
          </View>
          <T style={styles.mark}>推し帳</T>
        </View>
        <View style={styles.row}>
          <T>金額を表示</T>
          <Switch value={showAmount} onValueChange={setShowAmount} accessibilityLabel="金額を表示" />
        </View>
        <T style={styles.note}>金額はオフが標準です。画像はこの端末の中だけで作ります。</T>
        <PrimaryButton label="画像を保存" onPress={() => void save()} busy={saving} />
      </Screen>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <T style={styles.statLabel}>{label}</T>
      <T weight="display" style={styles.statValue}>{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 28, padding: 22, aspectRatio: 1080 / 1350, justifyContent: 'space-between' },
  kicker: { color: 'rgba(255,255,255,0.85)' },
  name: { color: colors.white, fontSize: 36 },
  photo: { width: '100%', height: 180, borderRadius: 18 },
  stats: { gap: 8 },
  stat: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  statLabel: { color: 'rgba(255,255,255,0.85)' },
  statValue: { color: colors.white, fontSize: 28 },
  mark: { color: 'rgba(255,255,255,0.8)', alignSelf: 'flex-end', fontSize: 12 },
  row: { marginTop: 16, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  note: { color: colors.muted, marginBottom: 12, lineHeight: 20 },
});
