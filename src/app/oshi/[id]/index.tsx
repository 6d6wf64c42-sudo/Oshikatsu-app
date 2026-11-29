import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { CollectionShelves } from '../../../components/CollectionShelf';
import { EmptyState, LocalImage, Screen, SecondaryButton, T } from '../../../components/ui';
import { anniversaryKindLabel, countdownLabel, upcomingCountdowns } from '../../../domain/anniversary';
import { softenColor, textOnColor } from '../../../domain/color';
import { formatLongDate, todayISODate } from '../../../domain/dates';
import { attendanceCount, collectionPoints, daysAsFan } from '../../../domain/fan';
import { formatYen, totalForOshi } from '../../../domain/money';
import { openExternalUrl } from '../../../files/links';
import { useStore } from '../../../store/Store';
import { colors } from '../../../theme';
import { errorMessage, singleParam } from '../../../utils';
import { useDialog } from '../../../components/dialogs';

export default function OshiRoomScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = singleParam(params.id);
  const { oshis, purchases, anniversaries, events, setMainOshi, mainOshiId } = useStore();
  const dialog = useDialog();
  const oshi = oshis.find((item) => item.id === id);
  const mine = anniversaries.filter((item) => item.oshiId === id);
  const countdowns = upcomingCountdowns(mine, todayISODate());
  const countdownById = new Map(countdowns.map((item) => [item.id, item]));
  const spent = id ? totalForOshi(purchases, id) : { total: 0, count: 0 };
  const attended = id ? attendanceCount(events, id) : 0;
  const points = collectionPoints(purchases.filter((item) => item.oshiId === id));
  const days = oshi ? daysAsFan(oshi.startedOn, todayISODate()) : null;

  if (!oshi) {
    return (
      <Screen>
        <EmptyState title="推しが見つかりません" body="削除されたか、まだ読み込めていません。" />
      </Screen>
    );
  }

  const wash = softenColor(oshi.color, 0.86);

  return (
    <>
      <Stack.Screen options={{ title: `${oshi.name}の部屋`, headerStyle: { backgroundColor: wash } }} />
      <Screen background={wash}>
        <View style={styles.hero}>
          {oshi.imagePath ? (
            <LocalImage path={oshi.imagePath} style={styles.heroImage} label={`${oshi.name}の画像`} />
          ) : (
            <View style={[styles.heroImage, styles.fallback, { backgroundColor: oshi.color }]}>
              <T weight="display" style={{ color: textOnColor(oshi.color), fontSize: 72 }}>
                {oshi.name.slice(0, 1)}
              </T>
            </View>
          )}
        </View>
        <View style={[styles.identity, { borderTopColor: oshi.color }]}>
          <T weight="display" style={styles.name}>
            {oshi.name}
          </T>
          <T style={styles.muted}>推しの部屋</T>
          <T>参戦 {attended}回 ・ コレクション {points}点{days !== null ? ` ・ 推して ${days}日` : ''}</T>
          <View style={styles.sectionHead}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/event/new', params: { oshiId: oshi.id } })}>
              <T weight="medium" style={{ color: oshi.color }}>現場を記録</T>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/share', params: { kind: 'oshi', oshiId: oshi.id } })}>
              <T weight="medium" style={{ color: oshi.color }}>カードを作る</T>
            </Pressable>
          </View>
          {mainOshiId === oshi.id ? (
            <T weight="bold" style={{ color: oshi.color }}>
              メイン推し
            </T>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => void setMainOshi(oshi.id)}>
              <T weight="medium" style={{ color: oshi.color }}>
                メイン推しにする
              </T>
            </Pressable>
          )}
        </View>

        {oshi.shopLinks.length > 0 ? (
          <View style={styles.section}>
            <T weight="display" style={styles.sectionTitle}>
              ショップ
            </T>
            {oshi.shopLinks.map((link) => (
              <Pressable
                key={link.id}
                accessibilityRole="button"
                onPress={() => void openExternalUrl(link.url).catch((error) => dialog.alert({ title: 'ページを開けませんでした', message: errorMessage(error) }))}
                style={styles.link}
              >
                <T weight="medium">{link.label}</T>
                <T numberOfLines={1} style={styles.muted}>
                  {link.url}
                </T>
              </Pressable>
            ))}
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <T weight="display" style={styles.sectionTitle}>
              記念日
            </T>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/anniversary/new', params: { oshiId: oshi.id } })}
            >
              <T weight="medium" style={{ color: oshi.color }}>
                追加
              </T>
            </Pressable>
          </View>
          {mine.length === 0 ? <T style={styles.muted}>誕生日、デビュー、発売日、イベントを登録できます。</T> : null}
          {mine
            .slice()
            .sort((a, b) => (countdownById.get(a.id)?.daysUntil ?? 9999) - (countdownById.get(b.id)?.daysUntil ?? 9999))
            .map((item) => {
              const countdown = countdownById.get(item.id);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/anniversary/[id]', params: { id: item.id } })}
                  style={[styles.countdown, { borderLeftColor: oshi.color }]}
                >
                  <View style={styles.countdownBody}>
                    <T style={styles.kind}>
                      {anniversaryKindLabel(item.kind)}
                      {item.repeatsYearly ? ' ・ 毎年' : ''}
                    </T>
                    <T weight="bold">{item.title}</T>
                    <T style={styles.muted}>{formatLongDate(countdown?.nextDate ?? item.date)}</T>
                  </View>
                  <T weight="display" style={[styles.days, { color: oshi.color }]}>
                    {countdown ? countdownLabel(countdown.daysUntil) : '終了'}
                  </T>
                </Pressable>
              );
            })}
        </View>

        <View style={styles.section}>
          <T weight="display" style={styles.sectionTitle}>
            コレクション棚
          </T>
          <CollectionShelves oshis={[oshi]} purchases={purchases} onlyOshiId={oshi.id} />
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/spending')}
          style={styles.spend}
        >
          <T style={styles.muted}>これまでの支出</T>
          <T weight="bold">
            {formatYen(spent.total)} ・ {spent.count}件
          </T>
        </Pressable>
        <View style={styles.edit}>
          <SecondaryButton
            label="プロフィールを編集"
            icon="pencil"
            onPress={() => router.push({ pathname: '/oshi/[id]/edit', params: { id: oshi.id } })}
          />
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, overflow: 'hidden', marginBottom: 14 },
  heroImage: { width: '100%', height: 280 },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  identity: { borderTopWidth: 4, paddingTop: 12, gap: 4, marginBottom: 8 },
  name: { fontSize: 32 },
  muted: { color: colors.muted, lineHeight: 20 },
  section: { marginTop: 22, gap: 8 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 20 },
  link: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 2,
  },
  countdown: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderLeftWidth: 5,
    padding: 12,
    gap: 8,
  },
  countdownBody: { flex: 1, gap: 2 },
  kind: { color: colors.muted, fontSize: 12 },
  days: { fontSize: 18 },
  spend: {
    marginTop: 22,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 4,
  },
  edit: { marginTop: 14 },
});
