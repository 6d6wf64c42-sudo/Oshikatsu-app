import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ANNIVERSARY_KINDS } from '../domain/anniversary';
import { textOnColor } from '../domain/color';
import { isValidISODate, shiftISODate, todayISODate } from '../domain/dates';
import { createId } from '../domain/id';
import type { Anniversary, AnniversaryKind } from '../domain/types';
import { isHttpUrl } from '../domain/url';
import { useStore } from '../store/Store';
import { colors } from '../theme';
import { errorMessage } from '../utils';
import { useDialog } from './dialogs';
import { IconButton, PrimaryButton, Screen, T, TextButton, TextField } from './ui';

export function AnniversaryForm({ oshiId, anniversary }: { oshiId: string; anniversary?: Anniversary }) {
  const { oshis, saveAnniversary, removeAnniversary } = useStore();
  const dialog = useDialog();
  const oshi = oshis.find((item) => item.id === oshiId);
  const [kind, setKind] = useState<AnniversaryKind>(anniversary?.kind ?? 'birthday');
  const [title, setTitle] = useState(anniversary?.title ?? '');
  const [date, setDate] = useState(anniversary?.date ?? todayISODate());
  const [repeatsYearly, setRepeatsYearly] = useState(anniversary?.repeatsYearly ?? true);
  const [shopUrl, setShopUrl] = useState(anniversary?.shopUrl ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function chooseKind(next: AnniversaryKind) {
    setKind(next);
    if (!anniversary) setRepeatsYearly(next === 'birthday' || next === 'debut');
  }

  async function onSave() {
    const nextErrors: Record<string, string> = {};
    const trimmed = title.trim();
    if (!trimmed) nextErrors.title = 'タイトルを入力してください';
    if (!isValidISODate(date)) nextErrors.date = 'YYYY-MM-DD の形式で入力してください';
    const url = shopUrl.trim();
    if (url && !isHttpUrl(url)) nextErrors.shopUrl = 'http または https のURLを入力してください';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !oshi) return;
    setSaving(true);
    try {
      await saveAnniversary({
        id: anniversary?.id ?? createId(),
        oshiId,
        kind,
        title: trimmed,
        date,
        repeatsYearly,
        shopUrl: url || null,
      });
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/oshi/[id]', params: { id: oshiId } });
    } catch (error) {
      await dialog.alert({ title: '保存できませんでした', message: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!anniversary) return;
    const ok = await dialog.confirm({
      title: '記念日を削除',
      message: `「${anniversary.title}」を削除します。`,
      confirmLabel: '削除する',
      cancelLabel: 'やめる',
      destructive: true,
    });
    if (!ok) return;
    await removeAnniversary(anniversary.id);
    if (router.canGoBack()) router.back();
  }

  if (!oshi) {
    return (
      <Screen>
        <T>推しが見つかりません。</T>
      </Screen>
    );
  }

  return (
    <Screen>
      <T style={styles.caption}>{oshi.name}の記念日</T>
      <View style={styles.kinds}>
        {ANNIVERSARY_KINDS.map((item) => {
          const selected = item.id === kind;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              onPress={() => chooseKind(item.id)}
              style={[styles.kind, selected && { backgroundColor: oshi.color, borderColor: oshi.color }]}
            >
              <T weight="medium" style={{ color: selected ? textOnColor(oshi.color) : colors.ink, fontSize: 13 }}>
                {item.label}
              </T>
            </Pressable>
          );
        })}
      </View>
      <TextField label="タイトル" value={title} onChangeText={setTitle} placeholder="例: 誕生日" error={errors.title} maxLength={60} />
      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          日付
        </T>
        <View style={styles.dateRow}>
          <IconButton
            icon="chevron-back"
            label="前日"
            onPress={() => setDate((value) => (isValidISODate(value) ? shiftISODate(value, -1) : todayISODate()))}
          />
          <TextField
            label="日付"
            value={date}
            onChangeText={setDate}
            autoCapitalize="none"
            error={errors.date}
            containerStyle={styles.dateInput}
          />
          <IconButton
            icon="chevron-forward"
            label="翌日"
            onPress={() => setDate((value) => (isValidISODate(value) ? shiftISODate(value, 1) : todayISODate()))}
          />
        </View>
      </View>
      <View style={styles.kinds}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setRepeatsYearly(true)}
          style={[styles.kind, repeatsYearly && { backgroundColor: oshi.color, borderColor: oshi.color }]}
        >
          <T weight="medium" style={{ color: repeatsYearly ? textOnColor(oshi.color) : colors.ink }}>
            毎年
          </T>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setRepeatsYearly(false)}
          style={[styles.kind, !repeatsYearly && { backgroundColor: oshi.color, borderColor: oshi.color }]}
        >
          <T weight="medium" style={{ color: !repeatsYearly ? textOnColor(oshi.color) : colors.ink }}>
            この日だけ
          </T>
        </Pressable>
      </View>
      <TextField
        label="ショップURL"
        value={shopUrl}
        onChangeText={setShopUrl}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        placeholder="https://"
        error={errors.shopUrl}
        hint="発売日やイベントの購入ページがあれば。"
      />
      <View style={styles.save}>
        <PrimaryButton label={anniversary ? '変更を保存' : '記念日を登録'} onPress={onSave} busy={saving} />
        {anniversary ? <TextButton label="この記念日を削除" destructive onPress={onDelete} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  caption: { color: colors.muted, fontSize: 13, marginBottom: 8 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  kind: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  block: { marginTop: 14, marginBottom: 8 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dateInput: { flex: 1 },
  save: { marginTop: 18 },
});
