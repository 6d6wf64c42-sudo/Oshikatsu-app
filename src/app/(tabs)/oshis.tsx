import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { EmptyState, OshiAvatar, Screen, SecondaryButton, T } from '../../components/ui';
import { formatYen, totalForOshi } from '../../domain/money';
import { useStore } from '../../store/Store';
import { colors } from '../../theme';

export default function OshisScreen() {
  const { oshis, purchases } = useStore();

  return (
    <Screen insetTop>
      <View style={styles.header}>
        <View>
          <T weight="display" style={styles.title}>
            推し
          </T>
          <T style={styles.subtitle}>{oshis.length}人</T>
        </View>
        <SecondaryButton label="追加" icon="add" onPress={() => router.push('/oshi/new')} />
      </View>
      {oshis.length === 0 ? (
        <EmptyState
          title="まだ推しがいません"
          body="名前、色、ショップリンクを登録すると、グッズを紐づけられます。"
          actionLabel="推しを登録"
          onAction={() => router.push('/oshi/new')}
        />
      ) : (
        <View style={styles.list}>
          {oshis.map((oshi) => {
            const spent = totalForOshi(purchases, oshi.id);
            return (
              <Pressable
                key={oshi.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/oshi/[id]', params: { id: oshi.id } })}
                style={styles.card}
              >
                <OshiAvatar name={oshi.name} color={oshi.color} imagePath={oshi.imagePath} size={64} />
                <View style={styles.body}>
                  <T weight="display" style={styles.name}>
                    {oshi.name}
                  </T>
                  <T style={styles.meta}>
                    累計 {formatYen(spent.total)} ・ {spent.count}件
                    {oshi.shopLinks.length > 0 ? ` ・ ショップ${oshi.shopLinks.length}` : ''}
                  </T>
                </View>
                <View style={[styles.color, { backgroundColor: oshi.color }]} />
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12 },
  title: { fontSize: 32 },
  subtitle: { color: colors.muted },
  list: { gap: 12 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  body: { flex: 1, gap: 4 },
  name: { fontSize: 20 },
  meta: { color: colors.muted, fontSize: 13 },
  color: { width: 10, height: 36, borderRadius: 999 },
});
