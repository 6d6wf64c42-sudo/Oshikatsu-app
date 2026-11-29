import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { isValidISODate, shiftISODate, todayISODate } from '../domain/dates';
import { CATEGORY_LABEL, GOODS_STATUS_LABEL, TRADE_STATUS_LABEL } from '../domain/fan';
import { createId } from '../domain/id';
import { parseYenInput } from '../domain/money';
import type { GoodsStatus, Purchase, PurchaseCategory, TradeStatus } from '../domain/types';
import { isHttpUrl } from '../domain/url';
import { compressAndStore } from '../files/images';
import { deletePath } from '../files/mediaStore';
import { useStore } from '../store/Store';
import { colors } from '../theme';
import { errorMessage } from '../utils';
import { useDialog } from './dialogs';
import {
  EmptyState,
  IconButton,
  LocalImage,
  OshiAvatar,
  PrimaryButton,
  Screen,
  SecondaryButton,
  T,
  TextField,
} from './ui';

export function PurchaseForm({
  purchase,
  prefill,
  linkedEventId = null,
  initialCategory = 'goods',
}: {
  purchase?: Purchase;
  prefill?: Purchase;
  linkedEventId?: string | null;
  initialCategory?: PurchaseCategory;
}) {
  const { oshis, savePurchase } = useStore();
  const dialog = useDialog();
  const source = purchase ?? prefill;
  const [draftId] = useState(() => purchase?.id ?? createId());
  const [originalPhotos] = useState<string[]>(() => purchase?.photoPaths ?? []);
  const [productName, setProductName] = useState(source?.productName ?? '');
  const [oshiId, setOshiId] = useState(source?.oshiId ?? '');
  const [amountText, setAmountText] = useState(source ? String(source.amount) : '');
  const [quantity, setQuantity] = useState(source?.quantity ?? 1);
  const [purchasedAt, setPurchasedAt] = useState(purchase?.purchasedAt ?? todayISODate());
  const [goodsStatus, setGoodsStatus] = useState<GoodsStatus>(purchase?.goodsStatus ?? 'unopened');
  const [tradeStatus, setTradeStatus] = useState<TradeStatus>(purchase?.tradeStatus ?? 'none');
  const [tradeMemo, setTradeMemo] = useState(purchase?.tradeMemo ?? '');
  const [category, setCategory] = useState<PurchaseCategory>(purchase?.category ?? initialCategory);
  const [purchaseUrl, setPurchaseUrl] = useState(source?.purchaseUrl ?? '');
  const [memo, setMemo] = useState(source?.memo ?? '');
  const [photos, setPhotos] = useState<string[]>(purchase?.photoPaths ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const savedRef = useRef(false);
  const photosRef = useRef(photos);
  const effectiveOshiId = oshiId || (oshis.length === 1 ? oshis[0].id : '');

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    return () => {
      if (savedRef.current) return;
      for (const path of photosRef.current) {
        if (!originalPhotos.includes(path)) void deletePath(path);
      }
    };
  }, [originalPhotos]);

  if (oshis.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="まず推しを登録しよう"
          body="購入記録には推しが必要です。"
          actionLabel="推しを登録"
          onAction={() => router.push('/oshi/new')}
        />
      </Screen>
    );
  }

  async function addAssets(assets: ImagePicker.ImagePickerAsset[]) {
    const room = 3 - photosRef.current.length;
    const chosen = assets.slice(0, room);
    for (const asset of chosen) {
      const path = `images/purchase/${draftId}/${createId()}.jpg`;
      await compressAndStore(asset.uri, path);
      setPhotos((current) => (current.length >= 3 ? current : [...current, path]));
    }
  }

  async function pickFromLibrary() {
    if (photos.length >= 3) {
      await dialog.alert({ title: '写真は3枚までです' });
      return;
    }
    setPicking(true);
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        await dialog.alert({
          title: '写真へのアクセスが必要です',
          message: '端末の設定から写真へのアクセスを許可してください。',
        });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 3 - photos.length,
        quality: 1,
      });
      if (result.canceled) return;
      await addAssets(result.assets);
    } catch (error) {
      await dialog.alert({ title: '写真を保存できませんでした', message: errorMessage(error) });
    } finally {
      setPicking(false);
    }
  }

  async function takePhoto() {
    if (photos.length >= 3) {
      await dialog.alert({ title: '写真は3枚までです' });
      return;
    }
    setPicking(true);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        await dialog.alert({
          title: 'カメラへのアクセスが必要です',
          message: '端末の設定からカメラへのアクセスを許可してください。',
        });
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled) return;
      await addAssets(result.assets);
    } catch (error) {
      await dialog.alert({ title: '写真を保存できませんでした', message: errorMessage(error) });
    } finally {
      setPicking(false);
    }
  }

  function removePhoto(path: string) {
    setPhotos((current) => current.filter((item) => item !== path));
    if (!originalPhotos.includes(path)) void deletePath(path);
  }

  function changeDay(delta: number) {
    if (!isValidISODate(purchasedAt)) {
      setPurchasedAt(todayISODate());
      return;
    }
    setPurchasedAt(shiftISODate(purchasedAt, delta));
  }

  async function onSave() {
    const nextErrors: Record<string, string> = {};
    const trimmedName = productName.trim();
    if (!trimmedName) nextErrors.productName = '商品名を入力してください';
    if (!oshis.some((oshi) => oshi.id === effectiveOshiId)) nextErrors.oshiId = '推しを選んでください';
    const amount = parseYenInput(amountText);
    if (amountText.trim() === '') nextErrors.amount = '金額を入力してください';
    else if (amount === null) nextErrors.amount = '0以上の整数で入力してください';
    if (!isValidISODate(purchasedAt)) nextErrors.purchasedAt = 'YYYY-MM-DD の形式で入力してください';
    const url = purchaseUrl.trim();
    if (url && !isHttpUrl(url)) nextErrors.purchaseUrl = 'http または https のURLを入力してください';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || amount === null) return;
    setSaving(true);
    try {
      await savePurchase({
        id: draftId,
        oshiId: effectiveOshiId,
        productName: trimmedName,
        amount,
        quantity,
        purchasedAt,
        opened: goodsStatus === 'opened',
        goodsStatus,
        tradeStatus,
        tradeMemo: tradeStatus === 'none' ? '' : tradeMemo.trim(),
        eventId: purchase?.eventId ?? linkedEventId,
        category,
        purchaseUrl: url || null,
        memo: memo.trim(),
        photoPaths: photos,
      });
      savedRef.current = true;
      for (const path of originalPhotos) {
        if (!photos.includes(path)) await deletePath(path);
      }
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (error) {
      savedRef.current = false;
      await dialog.alert({ title: '保存できませんでした', message: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          写真（最大3枚）
        </T>
        <View style={styles.photos}>
          {photos.map((path) => (
            <View key={path} style={styles.photo}>
              <LocalImage path={path} style={styles.photoImage} label="購入したグッズ" />
              <Pressable style={styles.remove} onPress={() => removePhoto(path)} accessibilityLabel="写真を削除">
                <T weight="bold" style={styles.removeText}>
                  ×
                </T>
              </Pressable>
            </View>
          ))}
          {picking ? (
            <View style={[styles.photo, styles.photoBusy]}>
              <ActivityIndicator color={colors.accent} />
            </View>
          ) : null}
        </View>
        <View style={styles.photoActions}>
          <SecondaryButton label="アルバム" icon="image" fill onPress={pickFromLibrary} disabled={picking || photos.length >= 3} />
          {Platform.OS !== 'web' ? (
            <SecondaryButton label="撮影" icon="camera" fill onPress={takePhoto} disabled={picking || photos.length >= 3} />
          ) : null}
        </View>
      </View>

      <TextField
        label="商品名"
        value={productName}
        onChangeText={setProductName}
        placeholder="例: アクリルスタンド"
        error={errors.productName}
        maxLength={80}
      />
      <View style={styles.gap} />

      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          推し
        </T>
        <View style={styles.oshis}>
          {oshis.map((oshi) => {
            const selected = oshi.id === effectiveOshiId;
            return (
              <Pressable
                key={oshi.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setOshiId(oshi.id)}
                style={[styles.oshiChoice, selected && { borderColor: oshi.color }]}
              >
                <OshiAvatar name={oshi.name} color={oshi.color} imagePath={oshi.imagePath} size={48} />
                <T weight="medium" numberOfLines={1} style={styles.oshiName}>
                  {oshi.name}
                </T>
              </Pressable>
            );
          })}
        </View>
        {errors.oshiId ? <T style={styles.error}>{errors.oshiId}</T> : null}
      </View>

      <TextField
        label="支払金額"
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="number-pad"
        placeholder="1650"
        error={errors.amount}
        hint="この買い物で支払った合計です。個数には掛けません。0円も記録できます。"
      />
      <View style={styles.gap} />

      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          個数
        </T>
        <View style={styles.stepper}>
          <IconButton icon="remove" label="個数を減らす" onPress={() => setQuantity((value) => Math.max(1, value - 1))} />
          <T weight="display" style={styles.quantity}>
            {quantity}
          </T>
          <IconButton icon="add" label="個数を増やす" onPress={() => setQuantity((value) => Math.min(999, value + 1))} />
        </View>
      </View>

      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          購入日
        </T>
        <View style={styles.stepper}>
          <IconButton icon="chevron-back" label="前日" onPress={() => changeDay(-1)} />
          <TextField
            label="日付"
            value={purchasedAt}
            onChangeText={setPurchasedAt}
            autoCapitalize="none"
            error={errors.purchasedAt}
            containerStyle={styles.dateInput}
          />
          <IconButton icon="chevron-forward" label="翌日" onPress={() => changeDay(1)} />
        </View>
      </View>

      <ChoiceRow label="種類" value={category} options={CATEGORY_LABEL} onChange={setCategory} />
      <ChoiceRow
        label="グッズの状態"
        value={goodsStatus}
        options={GOODS_STATUS_LABEL}
        onChange={setGoodsStatus}
        hint="欲しいは支出にも予算にも入りません。予約中と支払い待ちは予定の支出です。"
      />
      <ChoiceRow label="譲渡・交換" value={tradeStatus} options={TRADE_STATUS_LABEL} onChange={setTradeStatus} />
      {tradeStatus !== 'none' ? (
        <TextField label="交換メモ" value={tradeMemo} onChangeText={setTradeMemo} placeholder="相手や発送のこと" maxLength={200} />
      ) : null}

      <TextField
        label="購入ページURL"
        value={purchaseUrl}
        onChangeText={setPurchaseUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://"
        error={errors.purchaseUrl}
        hint="再購入するときに、このURLをブラウザで開きます。"
      />
      <View style={styles.gap} />
      <TextField label="メモ" value={memo} onChangeText={setMemo} multiline placeholder="任意" maxLength={1000} />
      <View style={styles.gap} />
      <PrimaryButton label={purchase ? '変更を保存' : '記録する'} onPress={onSave} busy={saving} />
    </Screen>
  );
}

function ChoiceRow<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: Record<T, string>;
  onChange: (value: T) => void;
  hint?: string;
}) {
  return (
    <View style={styles.block}>
      <T weight="medium" style={styles.caption}>
        {label}
      </T>
      <View style={styles.statusRow}>
        {(Object.keys(options) as T[]).map((key) => {
          const selected = key === value;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              onPress={() => onChange(key)}
              style={[styles.status, selected && styles.statusOn]}
            >
              <T weight="medium" style={{ color: selected ? colors.white : colors.ink, fontSize: 13 }}>
                {options[key]}
              </T>
            </Pressable>
          );
        })}
      </View>
      {hint ? <T style={styles.caption}>{hint}</T> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8, marginBottom: 18 },
  gap: { height: 14 },
  caption: { fontSize: 13, color: colors.muted },
  photos: { flexDirection: 'row', gap: 8 },
  photo: { width: 96, height: 96, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.accentSoft },
  photoImage: { width: 96, height: 96 },
  photoBusy: { alignItems: 'center', justifyContent: 'center' },
  photoActions: { flexDirection: 'row', gap: 8 },
  remove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(36, 28, 26, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: colors.white, fontSize: 16, lineHeight: 18 },
  oshis: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  oshiChoice: {
    width: 92,
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: colors.surface,
  },
  oshiName: { fontSize: 12, maxWidth: 80 },
  error: { color: colors.accentDark, fontSize: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  quantity: { minWidth: 48, textAlign: 'center', fontSize: 28 },
  dateInput: { flex: 1 },
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  status: {
    minHeight: 40,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusOn: { backgroundColor: colors.good, borderColor: colors.good },
});
