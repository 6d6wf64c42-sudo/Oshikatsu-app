import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, MonthPager, Screen, T } from '../../components/ui';
import { currentYearMonth, formatLongDate, formatMonthTitle, shiftMonth } from '../../domain/dates';
import { breakdownByOshi, formatYen, groupByDate, monthSummary } from '../../domain/money';
import { useStore } from '../../store/Store';
import { colors } from '../../theme';

export default function SpendingScreen() {
  const { oshis, purchases } = useStore();
  const initial = currentYearMonth();
  const [cursor, setCursor] = useState(initial);
  const summary = monthSummary(purchases, cursor.year, cursor.month);
  const breakdown = breakdownByOshi(purchases, oshis, cursor.year, cursor.month);
  const groups = groupByDate(purchases, cursor.year, cursor.month);
  const oshiById = new Map(oshis.map((oshi) => [oshi.id, oshi]));

  return (
    <Screen insetTop>
      <T weight="display" style={styles.title}>
        支出
      </T>
      <MonthPager
        label={formatMonthTitle(cursor.year, cursor.month)}
        onPrevious={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))}
        onNext={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))}
      />
      <Card style={styles.totalCard}>
        <T style={styles.caption}>合計</T>
        <T weight="display" style={styles.total}>
          {formatYen(summary.total)}
        </T>
        <T style={styles.caption}>{summary.count}件</T>
      </Card>

      <T weight="display" style={styles.section}>
        推し別
      </T>
      {breakdown.length === 0 ? (
        <T style={styles.empty}>この月の記録はまだありません。</T>
      ) : (
        <View style={styles.bars}>
          {breakdown.map((row) => (
            <View key={row.oshiId} style={styles.barBlock}>
              <View style={styles.barLabel}>
                <View style={[styles.dot, { backgroundColor: row.color }]} />
                <T weight="medium" style={styles.barName}>
                  {row.name}
                </T>
                <T weight="bold">{formatYen(row.total)}</T>
              </View>
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    { width: `${Math.max(row.ratio * 100, row.total > 0 ? 6 : 0)}%`, backgroundColor: row.color },
                  ]}
                />
              </View>
              <T style={styles.barCount}>{row.count}件</T>
            </View>
          ))}
        </View>
      )}

      {groups.map((group) => (
        <View key={group.date} style={styles.group}>
          <T weight="medium" style={styles.date}>
            {formatLongDate(group.date)}
          </T>
          {group.items.map((purchase) => {
            const oshi = oshiById.get(purchase.oshiId);
            return (
              <Pressable
                key={purchase.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: purchase.id } })}
                style={styles.row}
              >
                <View style={[styles.dot, { backgroundColor: oshi?.color ?? colors.muted }]} />
                <View style={styles.rowBody}>
                  <T weight="medium">{purchase.productName}</T>
                  <T style={styles.caption}>
                    {oshi?.name ?? '推し'}
                    {!purchase.opened ? ' ・ 未開封' : ''}
                    {purchase.quantity > 1 ? ` ・ ${purchase.quantity}個` : ''}
                  </T>
                </View>
                <T weight="bold">{formatYen(purchase.amount)}</T>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, marginBottom: 8 },
  totalCard: { marginTop: 16, gap: 4 },
  caption: { color: colors.muted, fontSize: 13 },
  total: { fontSize: 36 },
  section: { fontSize: 20, marginTop: 24, marginBottom: 12 },
  empty: { color: colors.muted, lineHeight: 22 },
  bars: { gap: 14 },
  barBlock: { gap: 6 },
  barLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barName: { flex: 1 },
  track: { height: 12, borderRadius: 999, backgroundColor: colors.line, overflow: 'hidden' },
  bar: { height: 12, borderRadius: 999 },
  barCount: { color: colors.muted, fontSize: 12 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  group: { marginTop: 22, gap: 8 },
  date: { color: colors.muted },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  rowBody: { flex: 1, gap: 2 },
});
