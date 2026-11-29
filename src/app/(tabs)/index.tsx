import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EmptyState, LocalImage, OshiAvatar, Screen, SectionTitle, T } from '../../components/ui';
import { currentYearMonth, formatMonthTitle } from '../../domain/dates';
import { formatYen, monthSummary, recentPurchases } from '../../domain/money';
import { useStore } from '../../store/Store';
import { colors } from '../../theme';

export default function HomeScreen() {
  const { oshis, purchases } = useStore();
  const { year, month } = currentYearMonth();
  const summary = monthSummary(purchases, year, month);
  const recent = recentPurchases(purchases, 8);
  const oshiName = new Map(oshis.map((oshi) => [oshi.id, oshi.name]));

  return (
    <Screen insetTop>
      <T weight="display" style={styles.wordmark}>
        推し帳
      </T>
      <T style={styles.subtitle}>{formatMonthTitle(year, month)}の記録</T>

      {oshis.length === 0 ? (
        <View style={styles.gap}>
          <EmptyState
            title="まず推しを登録しよう"
            body="名前と色を決めると、グッズの記録と支出の集計がここから始まります。"
            actionLabel="推しを登録"
            onAction={() => router.push('/oshi/new')}
          />
        </View>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/spending')}
            style={styles.spend}
          >
            <View style={styles.blob} />
            <T weight="medium" style={styles.spendLabel}>
              今月の支出
            </T>
            <T weight="display" style={styles.spendYen}>
              {formatYen(summary.total)}
            </T>
            <T style={styles.spendCount}>{summary.count}件の記録</T>
          </Pressable>

          <SectionTitle>最近の記録</SectionTitle>
          {recent.length === 0 ? (
            <T style={styles.hint}>まだ記録がありません。右下の「記録」から追加できます。</T>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
              {recent.map((purchase) => (
                <Pressable
                  key={purchase.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: purchase.id } })}
                  style={styles.recent}
                >
                  {purchase.photoPaths[0] ? (
                    <LocalImage path={purchase.photoPaths[0]} style={styles.thumb} label={purchase.productName} />
                  ) : (
                    <View style={[styles.thumb, styles.thumbFallback]}>
                      <T weight="display" style={styles.thumbLetter}>
                        {purchase.productName.slice(0, 1)}
                      </T>
                    </View>
                  )}
                  <T numberOfLines={2} weight="medium" style={styles.recentName}>
                    {purchase.productName}
                  </T>
                  <T style={styles.recentMeta}>{oshiName.get(purchase.oshiId) ?? '推し'}</T>
                  <T weight="bold" style={styles.recentYen}>
                    {formatYen(purchase.amount)}
                  </T>
                </Pressable>
              ))}
            </ScrollView>
          )}

          <SectionTitle>推し</SectionTitle>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.oshiRow}>
            {oshis.map((oshi) => (
              <Pressable
                key={oshi.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/oshi/[id]', params: { id: oshi.id } })}
                style={styles.oshi}
              >
                <OshiAvatar name={oshi.name} color={oshi.color} imagePath={oshi.imagePath} size={64} />
                <T numberOfLines={1} weight="medium" style={styles.oshiName}>
                  {oshi.name}
                </T>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wordmark: { fontSize: 34 },
  subtitle: { color: colors.muted, marginBottom: 18 },
  gap: { marginTop: 12 },
  spend: {
    backgroundColor: colors.accent,
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.14)',
    right: -36,
    top: -48,
  },
  spendLabel: { color: 'rgba(255,255,255,0.86)', fontSize: 14 },
  spendYen: { color: colors.white, fontSize: 40, marginTop: 6 },
  spendCount: { color: 'rgba(255,255,255,0.9)', marginTop: 6 },
  hint: { color: colors.muted, lineHeight: 22 },
  recentRow: { gap: 12, paddingRight: 8 },
  recent: { width: 112, gap: 4 },
  thumb: { width: 112, height: 112, borderRadius: 18, backgroundColor: colors.accentSoft },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  thumbLetter: { color: colors.accent, fontSize: 28 },
  recentName: { fontSize: 13, lineHeight: 18 },
  recentMeta: { color: colors.muted, fontSize: 11 },
  recentYen: { color: colors.accent, fontSize: 13 },
  oshiRow: { gap: 14, paddingRight: 8 },
  oshi: { width: 76, alignItems: 'center', gap: 6 },
  oshiName: { fontSize: 12, maxWidth: 76, textAlign: 'center' },
});
