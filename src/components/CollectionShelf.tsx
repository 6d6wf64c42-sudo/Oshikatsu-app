import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { buildShelves, type ShelfCard } from '../domain/collection';
import type { Oshi, Purchase } from '../domain/types';
import { colors } from '../theme';
import { LocalImage, OshiAvatar, T } from './ui';

export function CollectionShelves({
  oshis,
  purchases,
  onlyOshiId,
  showHeading = true,
}: {
  oshis: Oshi[];
  purchases: Purchase[];
  onlyOshiId?: string;
  showHeading?: boolean;
}) {
  const byId = new Map(buildShelves(purchases).map((shelf) => [shelf.oshiId, shelf]));
  const visible = oshis.filter((oshi) => !onlyOshiId || oshi.id === onlyOshiId);
  const filled = visible.filter((oshi) => (byId.get(oshi.id)?.cards.length ?? 0) > 0);

  if (filled.length === 0) {
    return <T style={styles.empty}>まだ棚に並ぶグッズがありません。</T>;
  }

  return (
    <View style={styles.list}>
      {filled.map((oshi) => {
        const shelf = byId.get(oshi.id);
        if (!shelf) return null;
        return (
          <View key={oshi.id}>
            {showHeading ? (
              <View style={styles.heading}>
                <OshiAvatar name={oshi.name} color={oshi.color} imagePath={oshi.imagePath} size={36} />
                <View style={styles.headingText}>
                  <T weight="display" style={styles.oshiName}>
                    {oshi.name}
                  </T>
                  <T style={styles.meta}>
                    {shelf.cards.length}種 ・ {shelf.totalQuantity}個
                  </T>
                </View>
              </View>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {shelf.cards.map((card) => (
                <ShelfItem key={card.key} card={card} color={oshi.color} />
              ))}
            </ScrollView>
            <View style={[styles.plank, { borderBottomColor: oshi.color }]} />
          </View>
        );
      })}
    </View>
  );
}

function ShelfItem({ card, color }: { card: ShelfCard; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${card.productName} ${card.quantity}個`}
      onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: card.latestPurchaseId } })}
      style={styles.item}
    >
      <View style={[styles.photo, { backgroundColor: color }]}>
        {card.photoPath ? (
          <LocalImage path={card.photoPath} style={styles.photoImage} label={card.productName} />
        ) : (
          <T weight="display" style={styles.fallback}>
            {card.productName.slice(0, 1)}
          </T>
        )}
        {card.hasUnopened ? (
          <View style={styles.seal}>
            <T weight="bold" style={styles.sealText}>
              未開封
            </T>
          </View>
        ) : null}
      </View>
            <T numberOfLines={2} weight="medium" style={styles.name}>
              {card.productName} {card.quantity}個
            </T>
            {card.awaitingPayment ? <T style={styles.note}>支払い待ち</T> : card.reserved ? <T style={styles.note}>予約中</T> : null}
            {card.tradable ? <T style={styles.note}>出せる</T> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { gap: 22 },
  empty: { color: colors.muted, lineHeight: 22 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  headingText: { flex: 1 },
  oshiName: { fontSize: 18 },
  meta: { color: colors.muted, fontSize: 12 },
  row: { gap: 12, paddingBottom: 8, paddingRight: 8 },
  item: { width: 132, gap: 6 },
  photo: {
    width: 132,
    height: 148,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: { width: 132, height: 148 },
  fallback: { color: colors.white, fontSize: 32 },
  seal: {
    position: 'absolute',
    left: 8,
    top: 8,
    backgroundColor: colors.good,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  sealText: { color: colors.white, fontSize: 11 },
  name: { fontSize: 13, lineHeight: 18 },
  note: { color: colors.muted, fontSize: 11 },
  plank: {
    marginTop: -2,
    height: 12,
    borderRadius: 8,
    backgroundColor: '#D7B48A',
    borderBottomWidth: 4,
  },
});
