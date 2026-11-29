import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CollectionShelves } from '../../components/CollectionShelf';
import { Chip, EmptyState, LocalImage, MonthPager, Screen, T, TextField } from '../../components/ui';
import { softenColor } from '../../domain/color';
import { GOODS_STATUS_LABEL, filterGoods } from '../../domain/fan';
import type { GoodsStatus } from '../../domain/types';
import { currentYearMonth, formatMonthTitle, shiftMonth } from '../../domain/dates';
import { filterPurchases, formatYen } from '../../domain/money';
import { useMainOshi, useStore } from '../../store/Store';
import { colors } from '../../theme';

export default function GoodsScreen() {
  const { oshis, purchases } = useStore();
  const main = useMainOshi();
  const [view, setView] = useState<'shelf' | 'list'>('shelf');
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, 480) - 40;
  const cell = (cardWidth - 12) / 2;
  const [oshiId, setOshiId] = useState<string | null>(null);
  const [month, setMonth] = useState<{ year: number; month: number } | null>(null);
  const [unopenedOnly, setUnopenedOnly] = useState(false);
  const [query, setQuery] = useState('');
  const [goodsStatus, setGoodsStatus] = useState<GoodsStatus | null>(null);
  const [tradableOnly, setTradableOnly] = useState(false);
  const oshiById = new Map(oshis.map((oshi) => [oshi.id, oshi]));
  const names = new Map(oshis.map((oshi) => [oshi.id, oshi.name]));
  const searched = filterGoods(purchases, names, { query, oshiId, goodsStatus, tradableOnly, unopenedOnly });
  const filtered = filterPurchases(searched, {
    year: month?.year,
    month: month?.month,
  });

  return (
    <Screen insetTop background={main ? softenColor(main.color, 0.93) : colors.bg}>
      <T weight="display" style={styles.title}>
        グッズ
      </T>
      <TextField label="検索" value={query} onChangeText={setQuery} placeholder="商品名・メモ・推し" />
      <View style={styles.filters}>
        {(Object.keys(GOODS_STATUS_LABEL) as GoodsStatus[]).map((status) => (
          <Chip key={status} label={GOODS_STATUS_LABEL[status]} selected={goodsStatus === status} onPress={() => setGoodsStatus((current) => (current === status ? null : status))} />
        ))}
        <Chip label="出せる" selected={tradableOnly} onPress={() => setTradableOnly((value) => !value)} />
        {query || goodsStatus || tradableOnly || unopenedOnly ? (
          <Chip label="条件を消す" selected={false} onPress={() => { setQuery(''); setGoodsStatus(null); setTradableOnly(false); setUnopenedOnly(false); }} />
        ) : null}
      </View>
      <View style={styles.modeRow}>
        <Chip label="棚" selected={view === 'shelf'} onPress={() => setView('shelf')} />
        <Chip label="一覧" selected={view === 'list'} onPress={() => setView('list')} />
      </View>
      {view === 'shelf' ? (
        searched.length === 0 ? (
          <EmptyState title="条件に合うグッズはありません" body="検索や絞り込みを消すと、棚の全体に戻れます。" actionLabel="条件を消す" onAction={() => { setQuery(''); setGoodsStatus(null); setTradableOnly(false); setUnopenedOnly(false); }} />
        ) : (
          <CollectionShelves oshis={oshis} purchases={searched} />
        )
      ) : (
        <>
      <T style={styles.count}>{filtered.length}件</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        <Chip label="すべての推し" selected={!oshiId} onPress={() => setOshiId(null)} />
        {oshis.map((oshi) => (
          <Chip
            key={oshi.id}
            label={oshi.name}
            color={oshi.color}
            selected={oshiId === oshi.id}
            onPress={() => setOshiId(oshi.id)}
          />
        ))}
      </ScrollView>
      <View style={styles.monthRow}>
        {month ? (
          <MonthPager
            label={formatMonthTitle(month.year, month.month)}
            onPrevious={() => setMonth(shiftMonth(month.year, month.month, -1))}
            onNext={() => setMonth(shiftMonth(month.year, month.month, 1))}
          />
        ) : (
          <T weight="medium" style={styles.allMonths}>
            すべての月
          </T>
        )}
      </View>
      <View style={styles.filters}>
        <Chip
          label={month ? '全期間' : '月で絞る'}
          selected={!month}
          onPress={() => setMonth(month ? null : currentYearMonth())}
        />
        <Chip label="未開封のみ" selected={unopenedOnly} onPress={() => setUnopenedOnly((value) => !value)} />
      </View>
      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState
            title="グッズがありません"
            body={purchases.length === 0 ? '右下の「記録」から、写真つきで購入を残せます。' : 'フィルタを変えると表示されることがあります。'}
          />
        </View>
      ) : (
        <View style={styles.grid}>
          {filtered.map((purchase) => {
            const oshi = oshiById.get(purchase.oshiId);
            return (
              <Pressable
                key={purchase.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/purchase/[id]', params: { id: purchase.id } })}
                style={[styles.cell, { width: cell }]}
              >
                <View style={styles.imageWrap}>
                  {purchase.photoPaths[0] ? (
                    <LocalImage path={purchase.photoPaths[0]} style={styles.image} label={purchase.productName} />
                  ) : (
                    <View style={[styles.image, { backgroundColor: oshi?.color ?? colors.accentSoft }]} />
                  )}
                  {!purchase.opened ? (
                    <View style={styles.seal}>
                      <T weight="bold" style={styles.sealText}>
                        未開封
                      </T>
                    </View>
                  ) : null}
                </View>
                <T numberOfLines={2} weight="medium" style={styles.name}>
                  {purchase.productName}
                </T>
                <View style={styles.meta}>
                  <View style={[styles.dot, { backgroundColor: oshi?.color ?? colors.muted }]} />
                  <T numberOfLines={1} style={styles.oshi}>
                    {oshi?.name ?? '推し'}
                  </T>
                </View>
                <T weight="bold" style={styles.yen}>
                  {formatYen(purchase.amount)}
                  {purchase.quantity > 1 ? ` ×${purchase.quantity}` : ''}
                </T>
              </Pressable>
            );
          })}
        </View>
      )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 32 },
  modeRow: { flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 16 },
  count: { color: colors.muted, marginBottom: 12 },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  monthRow: { marginBottom: 12 },
  allMonths: { fontSize: 18 },
  empty: { marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cell: { gap: 6 },
  imageWrap: { borderRadius: 18, overflow: 'hidden' },
  image: { width: '100%', aspectRatio: 1, backgroundColor: colors.accentSoft },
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
  name: { fontSize: 14, lineHeight: 19 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  oshi: { color: colors.muted, fontSize: 12, flex: 1 },
  yen: { color: colors.accent, fontSize: 13 },
});
