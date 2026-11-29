import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';

import { DEFAULT_OSHI_COLOR, OSHI_PALETTE, normalizeHexColor, textOnColor } from '../domain/color';
import { isValidISODate, shiftISODate, todayISODate } from '../domain/dates';
import { createId } from '../domain/id';
import type { Oshi } from '../domain/types';
import { isHttpUrl } from '../domain/url';
import { compressAndStore } from '../files/images';
import { deletePath } from '../files/mediaStore';
import { useStore } from '../store/Store';
import { colors } from '../theme';
import { errorMessage } from '../utils';
import { useDialog } from './dialogs';
import {
  FieldError,
  LocalImage,
  PrimaryButton,
  Screen,
  IconButton,
  SecondaryButton,
  T,
  TextButton,
  TextField,
} from './ui';

type LinkDraft = { key: string; label: string; url: string };

export function OshiForm({ oshi }: { oshi?: Oshi }) {
  const { saveOshi, removeOshi, purchases } = useStore();
  const dialog = useDialog();
  const [draftId] = useState(() => oshi?.id ?? createId());
  const originalPath = oshi?.imagePath ?? null;
  const [name, setName] = useState(oshi?.name ?? '');
  const [startedOn, setStartedOn] = useState(oshi?.startedOn ?? '');
  const [colorText, setColorText] = useState(oshi?.color ?? DEFAULT_OSHI_COLOR);
  const [imagePath, setImagePath] = useState<string | null>(oshi?.imagePath ?? null);
  const [links, setLinks] = useState<LinkDraft[]>(
    oshi?.shopLinks.map((link) => ({ key: link.id, label: link.label, url: link.url })) ?? [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [picking, setPicking] = useState(false);
  const savedRef = useRef(false);
  const imageRef = useRef(imagePath);

  useEffect(() => {
    imageRef.current = imagePath;
  }, [imagePath]);

  useEffect(() => {
    return () => {
      const current = imageRef.current;
      if (!savedRef.current && current && current !== originalPath) {
        void deletePath(current);
      }
    };
  }, [originalPath]);

  const normalized = normalizeHexColor(colorText);

  async function pickImage(source: 'library' | 'camera') {
    if (picking) return;
    setPicking(true);
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        await dialog.alert({
          title: '写真へのアクセスが必要です',
          message: '端末の設定から、カメラまたは写真へのアクセスを許可してください。',
        });
        return;
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
          : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled || !result.assets[0]) return;
      const nextPath = `images/oshi/${draftId}-${createId()}.jpg`;
      await compressAndStore(result.assets[0].uri, nextPath);
      const previous = imageRef.current;
      setImagePath(nextPath);
      if (previous && previous !== originalPath && previous !== nextPath) {
        void deletePath(previous);
      }
    } catch (error) {
      await dialog.alert({ title: '写真を保存できませんでした', message: errorMessage(error) });
    } finally {
      setPicking(false);
    }
  }

  async function onSave() {
    const nextErrors: Record<string, string> = {};
    const trimmed = name.trim();
    if (!trimmed) nextErrors.name = '名前を入力してください';
    if (!normalized) nextErrors.color = '#RRGGBB の形式で入力してください';
    if (startedOn.trim() && !isValidISODate(startedOn.trim())) nextErrors.startedOn = 'YYYY-MM-DD の形式で入力してください';
    const shopLinks: { id: string; label: string; url: string }[] = [];
    links.forEach((link, index) => {
      const label = link.label.trim();
      const url = link.url.trim();
      if (!label && !url) return;
      if (!label) nextErrors[`link-${index}-label`] = '表示名を入力してください';
      if (!url || !isHttpUrl(url)) nextErrors[`link-${index}-url`] = 'http または https のURLを入力してください';
      if (label && url && isHttpUrl(url)) shopLinks.push({ id: link.key, label, url });
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !normalized) return;
    setSaving(true);
    try {
      await saveOshi({
        id: draftId,
        name: trimmed,
        color: normalized,
        imagePath,
        startedOn: startedOn.trim() || null,
        shopLinks,
      });
      savedRef.current = true;
      if (originalPath && originalPath !== imagePath) {
        await deletePath(originalPath);
      }
      if (router.canGoBack()) router.back();
      else router.replace('/oshis');
    } catch (error) {
      await dialog.alert({ title: '保存できませんでした', message: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!oshi) return;
    const count = purchases.filter((purchase) => purchase.oshiId === oshi.id).length;
    const ok = await dialog.confirm({
      title: '推しを削除',
      message:
        count > 0
          ? `「${oshi.name}」と、購入記録${count}件、写真を削除します。元に戻せません。`
          : `「${oshi.name}」を削除します。`,
      confirmLabel: '削除する',
      cancelLabel: 'やめる',
      destructive: true,
    });
    if (!ok) return;
    setSaving(true);
    try {
      savedRef.current = true;
      await removeOshi(oshi.id);
      if (router.canGoBack()) router.back();
      else router.replace('/oshis');
    } catch (error) {
      savedRef.current = false;
      await dialog.alert({ title: '削除できませんでした', message: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <View style={styles.previewRow}>
        <View style={[styles.preview, { backgroundColor: normalized ?? colors.line }]}>
          {imagePath ? (
            <LocalImage path={imagePath} style={styles.previewImage} label="推しの画像" />
          ) : (
            <T weight="display" style={{ color: textOnColor(normalized ?? DEFAULT_OSHI_COLOR), fontSize: 36 }}>
              {(name.trim() || '推').slice(0, 1)}
            </T>
          )}
          {picking ? (
            <View style={styles.picking}>
              <ActivityIndicator color={colors.white} />
            </View>
          ) : null}
        </View>
        <View style={styles.previewActions}>
          <SecondaryButton label="アルバム" icon="image" onPress={() => pickImage('library')} disabled={picking} />
          {Platform.OS !== 'web' ? (
            <SecondaryButton label="撮影" icon="camera" onPress={() => pickImage('camera')} disabled={picking} />
          ) : null}
          {imagePath ? (
            <TextButton
              label="画像を外す"
              onPress={() => {
                const current = imagePath;
                setImagePath(null);
                if (current !== originalPath) void deletePath(current);
              }}
            />
          ) : null}
        </View>
      </View>

      <TextField
        label="名前"
        value={name}
        onChangeText={setName}
        placeholder="例: 花子"
        error={errors.name}
        maxLength={60}
      />
      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          推し始めた日（任意）
        </T>
        <View style={styles.dateRow}>
          <IconButton
            icon="chevron-back"
            label="前日"
            onPress={() => setStartedOn((value) => (isValidISODate(value) ? shiftISODate(value, -1) : todayISODate()))}
          />
          <TextField
            label="日付"
            value={startedOn}
            onChangeText={setStartedOn}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            error={errors.startedOn}
            containerStyle={styles.dateInput}
          />
          <IconButton
            icon="chevron-forward"
            label="翌日"
            onPress={() => setStartedOn((value) => (isValidISODate(value) ? shiftISODate(value, 1) : todayISODate()))}
          />
        </View>
        {startedOn ? <TextButton label="日付を消す" onPress={() => setStartedOn('')} /> : null}
      </View>

      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          推しの色
        </T>
        <View style={styles.palette}>
          {OSHI_PALETTE.map((swatch) => {
            const selected = normalized === swatch;
            return (
              <Pressable
                key={swatch}
                accessibilityRole="button"
                accessibilityLabel={`色 ${swatch}`}
                onPress={() => setColorText(swatch)}
                style={[styles.swatch, { backgroundColor: swatch }, selected && styles.swatchSelected]}
              />
            );
          })}
        </View>
        <TextField
          label="色コード"
          value={colorText}
          onChangeText={setColorText}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="#C5365F"
          error={errors.color}
        />
      </View>

      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          ショップリンク
        </T>
        <T style={styles.hint}>再購入するとき、購入ページURLが無い場合の候補になります。</T>
        {links.map((link, index) => (
          <View key={link.key} style={styles.linkCard}>
            <TextField
              label="表示名"
              value={link.label}
              onChangeText={(label) =>
                setLinks((current) => current.map((item) => (item.key === link.key ? { ...item, label } : item)))
              }
              placeholder="例: 公式ショップ"
              error={errors[`link-${index}-label`]}
            />
            <TextField
              label="URL"
              value={link.url}
              onChangeText={(url) =>
                setLinks((current) => current.map((item) => (item.key === link.key ? { ...item, url } : item)))
              }
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://"
              error={errors[`link-${index}-url`]}
            />
            <TextButton label="このリンクを削除" onPress={() => setLinks((current) => current.filter((item) => item.key !== link.key))} />
          </View>
        ))}
        <SecondaryButton
          label="リンクを追加"
          icon="add"
          onPress={() => setLinks((current) => [...current, { key: createId(), label: '', url: '' }])}
        />
      </View>

      <FieldError message={errors.form} />
      <PrimaryButton label={oshi ? '変更を保存' : '推しを登録'} onPress={onSave} busy={saving} />
      {oshi ? <TextButton label="この推しを削除" destructive onPress={onDelete} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  previewRow: { flexDirection: 'row', gap: 16, marginBottom: 20, alignItems: 'center' },
  preview: {
    width: 108,
    height: 108,
    borderRadius: 28,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: { width: 108, height: 108 },
  previewActions: { flex: 1, gap: 8 },
  picking: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(36, 28, 26, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  block: { gap: 10, marginTop: 8, marginBottom: 20 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateInput: { flex: 1 },
  caption: { fontSize: 13, color: colors.muted },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatch: { width: 36, height: 36, borderRadius: 18 },
  swatchSelected: { borderWidth: 3, borderColor: colors.ink },
  linkCard: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
    gap: 8,
  },
});
