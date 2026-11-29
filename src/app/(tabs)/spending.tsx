import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, MonthPager, PrimaryButton, Screen, T, TextField } from '../../components/ui';
import { currentYearMonth, formatLongDate, formatMonthTitle, shiftMonth } from '../../domain/dates';
import { CATEGORY_LABEL, attendanceCount, budgetMessage, collectionPoints, monthBudgetSnapshot, unopenedPoints } from '../../domain/fan';
import { breakdownByOshi, formatYen, groupByDate, monthSummary, parseYenInput, spendClass } from '../../domain/money';
import { useStore } from '../../store/Store';
import { colors } from '../../theme';

export default function SpendingScreen() {
  const { oshis, purchases, events, monthlyBudget, setMonthlyBudget } = useStore();
  const initial = currentYearMonth();
  const [cursor, setCursor] = useState(initial);
  const [budgetText, setBudgetText] = useState(monthlyBudget === null ? '' : String(monthlyBudget));
  const [period, setPeriod] = useState<'month' | 'year' | 'all'>('month');
  const confirmedPurchases = purchases.filter((item) => spendClass(item) === 'confirmed');
  const summary = monthSummary(confirmedPurchases, cursor.year, cursor.month);
  const budget = monthBudgetSnapshot(purchases, cursor.year, cursor.month, monthlyBudget);
  const warning = budgetMessage(budget.level);
  const breakdown = breakdownByOshi(confirmedPurchases, oshis, cursor.year, cursor.month);
  const groups = groupByDate(confirmedPurchases, cursor.year, cursor.month);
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
        <T weight="display" style={styles.section}>今月の予算</T>
        {monthlyBudget === null ? (
          <T style={styles.caption}>月の予算はまだありません。</T>
        ) : (
          <>
            <T>確定 {formatYen(budget.confirmed)} ・ 予定 {formatYen(budget.planned)}</T>
            <T>予算 {formatYen(monthlyBudget)} ・ 残り {formatYen(monthlyBudget - budget.confirmed - budget.planned)}</T>
            {warning ? <T weight="bold" style={budget.level === 'over_confirmed' ? styles.warnStrong : styles.warn}>{warning}</T> : null}
          </>
        )}
        <TextField label="月の予算（円）" value={budgetText} onChangeText={setBudgetText} keyboardType="number-pad" placeholder="空欄で解除" />
        <PrimaryButton
          label={monthlyBudget === null ? '月の予算を決める' : '予算を保存'}
          onPress={() => {
            const trimmed = budgetText.trim();
            if (!trimmed) {
              void setMonthlyBudget(null);
              return;
            }
            const amount = parseYenInput(trimmed);
            if (amount === null) return;
            void setMonthlyBudget(amount);
          }}
        />
      </Card>
      <Card style={styles.totalCard}>
        <T style={styles.caption}>合計</T>
        <T weight="display" style={styles.total}>
          {formatYen(summary.total)}
        </T>
        <T style={styles.caption}>{summary.count}件</T>
      </Card>

      <T weight="display" style={styles.section}>これまでの統計</T>
      <View style={styles.period}>
        {([['month', '今月'], ['year', '今年'], ['all', '全期間']] as const).map(([key, label]) => (
          <Pressable key={key} accessibilityRole="button" onPress={() => setPeriod(key)}>
            <T weight={period === key ? 'bold' : 'medium'} style={period === key ? styles.periodOn : styles.caption}>
              {label}
            </T>
          </Pressable>
        ))}
      </View>
      <StatsBlock purchases={purchases} events={events} oshis={oshis} period={period} />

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
                    {` ・ ${purchase.goodsStatus === 'unopened' ? '未開封' : purchase.goodsStatus === 'opened' ? '開封済み' : purchase.goodsStatus === 'wanted' ? '欲しい' : purchase.goodsStatus === 'reserved' ? '予約中' : '支払い待ち'}`}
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

function StatsBlock({
  purchases,
  events,
  oshis,
  period,
}: {
  purchases: ReturnType<typeof useStore>['purchases'];
  events: ReturnType<typeof useStore>['events'];
  oshis: ReturnType<typeof useStore>['oshis'];
  period: 'month' | 'year' | 'all';
}) {
  const now = currentYearMonth();
  const scoped = purchases.filter((item) => {
    if (period === 'all') return true;
    if (!item.purchasedAt.startsWith(String(period === 'year' ? now.year : `${now.year}-${String(now.month).padStart(2, '0')}`).slice(0, period === 'year' ? 4 : 7))) return false;
    return true;
  });
  const confirmed = scoped.filter((item) => spendClass(item) === 'confirmed');
  const total = confirmed.reduce((sum, item) => sum + item.amount, 0);
  const byCategory = new Map<string, number>();
  for (const item of confirmed) byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + item.amount);
  return (
    <Card style={styles.totalCard}>
      <T>合計 {formatYen(total)} ・ {confirmed.length}件</T>
      <T>参戦 {attendanceCount(events.filter((event) => period === 'all' || event.date.startsWith(period === 'year' ? String(now.year) : `${now.year}-${String(now.month).padStart(2, '0')}`)))}回</T>
      <T>コレクション {collectionPoints(scoped)}点 ・ 未開封 {unopenedPoints(scoped)}点</T>
      {[...byCategory.entries()].map(([category, amount]) => (
        <T key={category}>{CATEGORY_LABEL[category as keyof typeof CATEGORY_LABEL] ?? category} {formatYen(amount)}</T>
      ))}
      {oshis.map((oshi) => (
        <T key={oshi.id} style={styles.caption}>{oshi.name}の参戦 {attendanceCount(events, oshi.id)}回</T>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32, marginBottom: 8 },
  totalCard: { marginTop: 16, gap: 4 },
  caption: { color: colors.muted, fontSize: 13 },
  warn: { color: '#8A5A12', marginVertical: 6 },
  warnStrong: { color: colors.accentDark, marginVertical: 6 },
  period: { flexDirection: 'row', gap: 16, marginBottom: 8 },
  periodOn: { color: colors.accent },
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
