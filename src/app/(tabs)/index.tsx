import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CollectionShelves } from '../../components/CollectionShelf';
import { EmptyState, LocalImage, OshiAvatar, Screen, T } from '../../components/ui';
import { anniversaryKindLabel, countdownLabel, upcomingCountdowns } from '../../domain/anniversary';
import { TICKET_STATUS_LABEL, nextUpcomingEvent, todayTasks } from '../../domain/fan';
import { softenColor, textOnColor } from '../../domain/color';
import { currentYearMonth, formatMonthTitle, todayISODate } from '../../domain/dates';
import { formatYen, monthSummary, recentPurchases } from '../../domain/money';
import { useMainOshi, useStore } from '../../store/Store';
import { colors } from '../../theme';

export default function HomeScreen() {
  const { oshis, purchases, anniversaries, events, mainOshiId, setMainOshi } = useStore();
  const main = useMainOshi();
  const wash = main ? softenColor(main.color, 0.9) : colors.bg;
  const { year, month } = currentYearMonth();
  const summary = monthSummary(purchases, year, month);
  const countdowns = upcomingCountdowns(anniversaries, todayISODate(), 3);
  const oshiById = new Map(oshis.map((oshi) => [oshi.id, oshi]));
  const recent = recentPurchases(purchases.filter((item) => !main || item.oshiId === main.id), 6);
  const explicit = Boolean(main && main.id === mainOshiId);
  const today = todayISODate();
  const upcoming = nextUpcomingEvent(events, today);
  const tasks = todayTasks(
    events,
    purchases.map((item) => ({ ...item, eventDate: events.find((event) => event.id === item.eventId)?.date ?? null })),
    today,
  );

  return (
    <Screen insetTop background={wash}>
      <T weight="display" style={styles.wordmark}>
        推し帳
      </T>
      <T style={styles.subtitle}>今日の推し活</T>

      {oshis.length === 0 || !main ? (
        <EmptyState
          title="まず推しを登録しよう"
          body="色と写真で部屋ができます。記念日とグッズの棚も、そこから始まります。"
          actionLabel="推しを登録"
          onAction={() => router.push('/oshi/new')}
        />
      ) : (
        <>
          <T style={styles.pickHint}>{explicit ? 'メイン推し' : 'タップでメイン推しにする'}</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.picker}>
            {oshis.map((oshi) => {
              const selected = oshi.id === main.id;
              return (
                <Pressable
                  key={oshi.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${oshi.name}をメイン推しにする`}
                  onPress={() => void setMainOshi(oshi.id)}
                  style={styles.pick}
                >
                  <View style={selected ? [styles.pickRing, { borderColor: oshi.color }] : undefined}>
                    <OshiAvatar name={oshi.name} color={oshi.color} imagePath={oshi.imagePath} size={58} />
                  </View>
                  <T numberOfLines={1} weight={selected ? 'bold' : 'medium'} style={styles.pickName}>
                    {oshi.name}
                  </T>
                  {selected && explicit ? (
                    <T weight="bold" style={[styles.mainBadge, { color: oshi.color }]}>
                      メイン
                    </T>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${main.name}の部屋を見る`}
            onPress={() => router.push({ pathname: '/oshi/[id]', params: { id: main.id } })}
            style={styles.hero}
          >
            {main.imagePath ? (
              <LocalImage path={main.imagePath} style={styles.heroImage} label={`${main.name}の画像`} />
            ) : (
              <View style={[styles.heroImage, styles.heroFallback, { backgroundColor: main.color }]}>
                <T weight="display" style={{ color: textOnColor(main.color), fontSize: 64 }}>
                  {main.name.slice(0, 1)}
                </T>
              </View>
            )}
            <View style={styles.heroBody}>
              <View style={[styles.heroBar, { backgroundColor: main.color }]} />
              <View style={styles.heroText}>
                <T weight="display" style={styles.heroName}>
                  {main.name}の部屋
                </T>
                <T style={styles.heroLink}>部屋を見る</T>
              </View>
            </View>
          </Pressable>

          <View style={styles.actionRow}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/event/new', params: { oshiId: main.id } })} style={styles.action}>
              <T weight="medium">現場を記録</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/share', params: { kind: 'month' } })} style={styles.action}>
              <T weight="medium">カードを作る</T>
            </Pressable>
          </View>

          <T weight="display" style={styles.section}>次の現場</T>
          {upcoming ? (
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/event/[id]', params: { id: upcoming.id } })} style={styles.countdown}>
              <View style={styles.countdownBody}>
                <T style={styles.kind}>{TICKET_STATUS_LABEL[upcoming.ticketStatus]}</T>
                <T weight="bold">{upcoming.title}</T>
                <T style={styles.hint}>{upcoming.date}{upcoming.venue ? ` ・ ${upcoming.venue}` : ''}</T>
              </View>
            </Pressable>
          ) : (
            <T style={styles.hint}>次のライブやイベントは、まだ入っていません。</T>
          )}
          {tasks.length > 0 ? (
            <View style={styles.countdownList}>
              <T weight="medium" style={styles.hint}>今日やること</T>
              {tasks.map((task) => (
                <View key={task.id} style={styles.task}>
                  <T weight="bold">{task.title}</T>
                  <T style={styles.hint}>{task.detail}</T>
                </View>
              ))}
            </View>
          ) : null}

          <T weight="display" style={styles.section}>
            次の記念日
          </T>
          {countdowns.length === 0 ? (
            <T style={styles.hint}>誕生日や発売日を登録すると、ここにあと何日か出ます。</T>
          ) : (
            <View style={styles.countdownList}>
              {countdowns.map((item) => {
                const oshi = oshiById.get(item.oshiId);
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => router.push({ pathname: '/oshi/[id]', params: { id: item.oshiId } })}
                    style={[styles.countdown, { borderLeftColor: oshi?.color ?? colors.accent }]}
                  >
                    <View style={styles.countdownBody}>
                      <T style={styles.kind}>{anniversaryKindLabel(item.kind)}</T>
                      <T weight="bold">{item.title}</T>
                      <T style={styles.hint}>{oshi?.name}</T>
                    </View>
                    <T weight="display" style={[styles.days, { color: oshi?.color ?? colors.accent }]}>
                      {countdownLabel(item.daysUntil)}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          )}

          <T weight="display" style={styles.section}>
            コレクション
          </T>
          <CollectionShelves oshis={[main]} purchases={purchases} onlyOshiId={main.id} showHeading={false} />
          {recent.length > 0 ? (
            <T style={styles.recentNote}>最近の記録 {recent.length}件は棚にまとめています。</T>
          ) : null}

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate('/spending')}
            style={styles.spend}
          >
            <View>
              <T weight="medium" style={styles.hint}>
                {formatMonthTitle(year, month)}の支出
              </T>
              <T weight="display" style={styles.spendYen}>
                {formatYen(summary.total)}
              </T>
            </View>
            <T style={styles.hint}>{summary.count}件</T>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wordmark: { fontSize: 34 },
  subtitle: { color: colors.muted, marginBottom: 14 },
  pickHint: { color: colors.muted, fontSize: 12, marginBottom: 8 },
  picker: { gap: 14, paddingBottom: 8 },
  pick: { width: 72, alignItems: 'center', gap: 4 },
  pickRing: { borderWidth: 2, borderRadius: 40, padding: 2 },
  pickName: { fontSize: 12, maxWidth: 72, textAlign: 'center' },
  mainBadge: { fontSize: 11 },
  hero: {
    marginTop: 16,
    backgroundColor: colors.surface,
    borderRadius: 28,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
  },
  heroImage: { width: '100%', height: 220 },
  heroFallback: { alignItems: 'center', justifyContent: 'center' },
  heroBody: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  heroBar: { width: 6, alignSelf: 'stretch', borderRadius: 999 },
  heroText: { flex: 1, gap: 2 },
  heroName: { fontSize: 24 },
  heroLink: { color: colors.muted },
  section: { fontSize: 20, marginTop: 26, marginBottom: 10 },
  hint: { color: colors.muted, lineHeight: 20 },
  countdownList: { gap: 8 },
  countdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderLeftWidth: 5,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  countdownBody: { flex: 1, gap: 2 },
  kind: { color: colors.muted, fontSize: 12 },
  days: { fontSize: 22 },
  recentNote: { color: colors.muted, fontSize: 12, marginTop: 8 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  action: { flex: 1, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.line, paddingVertical: 12, alignItems: 'center' },
  task: { backgroundColor: colors.surface, borderRadius: 14, padding: 12, gap: 2 },
  spend: {
    marginTop: 22,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spendYen: { fontSize: 22 },
});
