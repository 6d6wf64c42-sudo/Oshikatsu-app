import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useDialog } from '../../../components/dialogs';
import { EmptyState, LocalImage, OshiAvatar, PrimaryButton, Screen, SecondaryButton, T, TextButton } from '../../../components/ui';
import { formatLongDate } from '../../../domain/dates';
import { GOODS_STATUS_LABEL, TRADE_STATUS_LABEL } from '../../../domain/fan';
import { formatYen } from '../../../domain/money';
import type { ShopLink } from '../../../domain/types';
import { openExternalUrl } from '../../../files/links';
import { useStore } from '../../../store/Store';
import { colors } from '../../../theme';
import { errorMessage, singleParam } from '../../../utils';

export default function PurchaseDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = singleParam(params.id);
  const { purchases, oshis, removePurchase } = useStore();
  const dialog = useDialog();
  const purchase = purchases.find((item) => item.id === id);
  const oshi = oshis.find((item) => item.id === purchase?.oshiId);
  const { width } = useWindowDimensions();
  const photoWidth = Math.min(width, 480) - 40;
  const [links, setLinks] = useState<ShopLink[] | null>(null);
  const [opening, setOpening] = useState(false);

  if (!purchase) {
    return (
      <Screen>
        <EmptyState title="記録が見つかりません" body="削除されたか、まだ読み込めていません。" />
      </Screen>
    );
  }

  const record = purchase;

  async function askToRecord() {
    const ok = await dialog.confirm({
      title: '再購入',
      message: 'この内容で新しく記録する？',
      confirmLabel: '記録する',
      cancelLabel: 'いまはしない',
    });
    if (ok) router.push({ pathname: '/purchase/new', params: { from: record.id } });
  }

  async function repurchase() {
    if (opening) return;
    setOpening(true);
    try {
      if (record.purchaseUrl) {
        await openExternalUrl(record.purchaseUrl);
        await askToRecord();
        return;
      }
      const choices = oshi?.shopLinks ?? [];
      if (choices.length > 0) {
        setLinks(choices);
        return;
      }
      await dialog.alert({
        title: 'リンクがありません',
        message: '購入ページのURLも、この推しのショップリンクも登録されていません。',
      });
      await askToRecord();
    } catch (error) {
      await dialog.alert({ title: 'ページを開けませんでした', message: errorMessage(error) });
    } finally {
      setOpening(false);
    }
  }

  async function openShopLink(url: string) {
    setLinks(null);
    setOpening(true);
    try {
      await openExternalUrl(url);
      await askToRecord();
    } catch (error) {
      await dialog.alert({ title: 'ページを開けませんでした', message: errorMessage(error) });
    } finally {
      setOpening(false);
    }
  }

  async function onDelete() {
    const ok = await dialog.confirm({
      title: '記録を削除',
      message: `「${record.productName}」を削除します。写真も消えます。`,
      confirmLabel: '削除する',
      cancelLabel: 'やめる',
      destructive: true,
    });
    if (!ok) return;
    try {
      await removePurchase(record.id);
      if (router.canGoBack()) router.back();
      else router.replace('/goods');
    } catch (error) {
      await dialog.alert({ title: '削除できませんでした', message: errorMessage(error) });
    }
  }

  return (
    <>
      <Stack.Screen options={{ title: 'グッズ詳細' }} />
      <Screen>
        {purchase.photoPaths.length > 0 ? (
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={styles.pager}>
            {purchase.photoPaths.map((path) => (
              <LocalImage
                key={path}
                path={path}
                label={purchase.productName}
                style={{ width: photoWidth, height: photoWidth * 0.72, borderRadius: 22 }}
              />
            ))}
          </ScrollView>
        ) : (
          <View style={[styles.placeholder, { height: 180, backgroundColor: oshi?.color ?? colors.accentSoft }]}>
            <T weight="display" style={styles.placeholderText}>
              {purchase.productName.slice(0, 1)}
            </T>
          </View>
        )}
        {purchase.photoPaths.length > 1 ? <T style={styles.photoHint}>横にスワイプして写真を切り替え</T> : null}

        <View style={styles.titleRow}>
          <View style={styles.titleBody}>
            <T weight="display" style={styles.product}>
              {purchase.productName}
            </T>
            <T weight="display" style={styles.yen}>
              {formatYen(purchase.amount)}
            </T>
          </View>
          <View style={styles.seal}>
            <T weight="bold" style={styles.sealText}>
              {GOODS_STATUS_LABEL[purchase.goodsStatus]}
            </T>
          </View>
          {purchase.tradeStatus !== 'none' ? <T style={styles.opened}>{TRADE_STATUS_LABEL[purchase.tradeStatus]}</T> : null}
        </View>

        {oshi ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/oshi/[id]', params: { id: oshi.id } })}
            style={styles.oshiRow}
          >
            <OshiAvatar name={oshi.name} color={oshi.color} imagePath={oshi.imagePath} size={42} />
            <T weight="medium">{oshi.name}</T>
          </Pressable>
        ) : (
          <T style={styles.meta}>推しが見つかりません</T>
        )}

        <View style={styles.facts}>
          <Fact label="購入日" value={formatLongDate(purchase.purchasedAt)} />
          <Fact label="個数" value={`${purchase.quantity}`} />
        </View>
        {purchase.purchaseUrl ? <T style={styles.url}>{purchase.purchaseUrl}</T> : null}
        {purchase.memo ? (
          <View style={styles.memo}>
            <T weight="medium" style={styles.meta}>
              メモ
            </T>
            <T style={styles.memoBody}>{purchase.memo}</T>
          </View>
        ) : null}

        <PrimaryButton label="再購入する" onPress={repurchase} busy={opening} />
        <View style={styles.actions}>
          <SecondaryButton
            label="編集"
            icon="pencil"
            fill
            onPress={() => router.push({ pathname: '/purchase/[id]/edit', params: { id: purchase.id } })}
          />
        </View>
        <TextButton label="この記録を削除" destructive onPress={onDelete} />
      </Screen>

      <Modal visible={links !== null} transparent animationType="fade" onRequestClose={() => setLinks(null)}>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <T weight="display" style={styles.sheetTitle}>
              ショップリンク
            </T>
            <T style={styles.meta}>購入ページURLが無いので、推しのリンクから開きます。</T>
            {links?.map((link) => (
              <Pressable key={link.id} accessibilityRole="button" onPress={() => openShopLink(link.url)} style={styles.link}>
                <T weight="medium">{link.label}</T>
                <T numberOfLines={1} style={styles.url}>
                  {link.url}
                </T>
              </Pressable>
            ))}
            <TextButton label="やめる" onPress={() => setLinks(null)} />
          </View>
        </View>
      </Modal>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <T style={styles.meta}>{label}</T>
      <T weight="medium">{value}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  pager: { marginBottom: 8 },
  photoHint: { color: colors.muted, fontSize: 12, marginBottom: 12 },
  placeholder: { borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  placeholderText: { color: colors.white, fontSize: 42 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 8 },
  titleBody: { flex: 1, gap: 4 },
  product: { fontSize: 26 },
  yen: { fontSize: 28, color: colors.accent },
  seal: { backgroundColor: colors.good, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  sealText: { color: colors.white, fontSize: 12 },
  opened: { color: colors.muted },
  oshiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    alignSelf: 'flex-start',
  },
  facts: { flexDirection: 'row', gap: 16, marginTop: 16, marginBottom: 12 },
  fact: { gap: 2 },
  meta: { color: colors.muted, fontSize: 13 },
  url: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  memo: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 6,
    marginBottom: 16,
  },
  memoBody: { lineHeight: 22 },
  actions: { flexDirection: 'row', marginTop: 10 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 28, 26, 0.45)',
    justifyContent: 'flex-end',
    padding: 16,
  },
  sheet: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  sheetTitle: { fontSize: 20 },
  link: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
});
