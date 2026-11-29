import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { isValidISODate, shiftISODate, todayISODate } from '../domain/dates';
import { TICKET_STATUS_LABEL } from '../domain/fan';
import { createId } from '../domain/id';
import type { FanEvent, TicketStatus } from '../domain/types';
import { isHttpUrl } from '../domain/url';
import { compressAndStore } from '../files/images';
import { deletePath } from '../files/mediaStore';
import { useStore } from '../store/Store';
import { colors } from '../theme';
import { errorMessage } from '../utils';
import { useDialog } from './dialogs';
import { IconButton, LocalImage, PrimaryButton, Screen, SecondaryButton, T, TextButton, TextField } from './ui';

export function EventForm({ event, initialOshiId }: { event?: FanEvent; initialOshiId?: string }) {
  const { oshis, saveEvent, removeEvent } = useStore();
  const dialog = useDialog();
  const [draftId] = useState(() => event?.id ?? createId());
  const [originalPhotos] = useState<string[]>(() => event?.photoPaths ?? []);
  const [title, setTitle] = useState(event?.title ?? '');
  const [oshiId, setOshiId] = useState(event?.oshiId ?? initialOshiId ?? '');
  const [date, setDate] = useState(event?.date ?? todayISODate());
  const [venue, setVenue] = useState(event?.venue ?? '');
  const [ticketStatus, setTicketStatus] = useState<TicketStatus>(event?.ticketStatus ?? 'none');
  const [seat, setSeat] = useState(event?.seat ?? '');
  const [ticketUrl, setTicketUrl] = useState(event?.ticketUrl ?? '');
  const [memo, setMemo] = useState(event?.memo ?? '');
  const [photos, setPhotos] = useState<string[]>(event?.photoPaths ?? []);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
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

  async function addPhoto() {
    if (photos.length >= 3) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      await dialog.alert({ title: '写真へのアクセスが必要です' });
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    const path = `images/event/${draftId}/${createId()}.jpg`;
    await compressAndStore(result.assets[0].uri, path);
    setPhotos((current) => [...current, path]);
  }

  async function onSave() {
    const nextErrors: Record<string, string> = {};
    if (!title.trim()) nextErrors.title = 'タイトルを入力してください';
    if (!oshis.some((oshi) => oshi.id === effectiveOshiId)) nextErrors.oshiId = '推しを選んでください';
    if (!isValidISODate(date)) nextErrors.date = 'YYYY-MM-DD の形式で入力してください';
    const url = ticketUrl.trim();
    if (url && !isHttpUrl(url)) nextErrors.ticketUrl = 'http または https のURLを入力してください';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSaving(true);
    try {
      await saveEvent({
        id: draftId,
        oshiId: effectiveOshiId,
        title: title.trim(),
        date,
        venue: venue.trim(),
        ticketStatus,
        seat: seat.trim(),
        ticketUrl: url || null,
        memo: memo.trim(),
        attendancePrompted: event?.attendancePrompted ?? false,
        photoPaths: photos,
      });
      savedRef.current = true;
      for (const path of originalPhotos) {
        if (!photos.includes(path)) await deletePath(path);
      }
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/event/[id]', params: { id: draftId } });
    } catch (error) {
      savedRef.current = false;
      await dialog.alert({ title: '保存できませんでした', message: errorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!event) return;
    const ok = await dialog.confirm({
      title: '現場の記録を削除',
      message: `「${event.title}」を削除します。`,
      confirmLabel: '削除する',
      destructive: true,
    });
    if (!ok) return;
    savedRef.current = true;
    await removeEvent(event.id);
    if (router.canGoBack()) router.back();
  }

  return (
    <Screen>
      <TextField label="タイトル" value={title} onChangeText={setTitle} placeholder="例: 東京公演" error={errors.title} maxLength={60} />
      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>
          推し
        </T>
        <View style={styles.wrap}>
          {oshis.map((oshi) => {
            const selected = oshi.id === effectiveOshiId;
            return (
              <Pressable key={oshi.id} accessibilityRole="button" onPress={() => setOshiId(oshi.id)} style={[styles.chip, selected && { backgroundColor: oshi.color, borderColor: oshi.color }]}>
                <T weight="medium" style={{ color: selected ? '#fff' : colors.ink }}>{oshi.name}</T>
              </Pressable>
            );
          })}
        </View>
        {errors.oshiId ? <T style={styles.error}>{errors.oshiId}</T> : null}
      </View>
      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>開催日</T>
        <View style={styles.dateRow}>
          <IconButton icon="chevron-back" label="前日" onPress={() => setDate((value) => (isValidISODate(value) ? shiftISODate(value, -1) : todayISODate()))} />
          <TextField label="日付" value={date} onChangeText={setDate} autoCapitalize="none" error={errors.date} containerStyle={styles.flex} />
          <IconButton icon="chevron-forward" label="翌日" onPress={() => setDate((value) => (isValidISODate(value) ? shiftISODate(value, 1) : todayISODate()))} />
        </View>
      </View>
      <TextField label="会場" value={venue} onChangeText={setVenue} placeholder="任意" maxLength={80} />
      <View style={styles.block}>
        <T weight="medium" style={styles.caption}>チケット</T>
        <View style={styles.wrap}>
          {(Object.keys(TICKET_STATUS_LABEL) as TicketStatus[]).map((key) => {
            const selected = key === ticketStatus;
            return (
              <Pressable key={key} accessibilityRole="button" onPress={() => setTicketStatus(key)} style={[styles.chip, selected && styles.chipOn]}>
                <T weight="medium" style={{ color: selected ? colors.white : colors.ink, fontSize: 13 }}>{TICKET_STATUS_LABEL[key]}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <TextField label="座席" value={seat} onChangeText={setSeat} placeholder="任意" maxLength={40} />
      <TextField label="チケットURL" value={ticketUrl} onChangeText={setTicketUrl} autoCapitalize="none" keyboardType="url" placeholder="https://" error={errors.ticketUrl} />
      <TextField label="メモ" value={memo} onChangeText={setMemo} multiline maxLength={200} />
      <View style={styles.photos}>
        {photos.map((path) => (
          <LocalImage key={path} path={path} style={styles.photo} label="現場の写真" />
        ))}
      </View>
      <SecondaryButton label="写真を追加" icon="image" onPress={() => void addPhoto().catch((error) => dialog.alert({ title: '写真を保存できませんでした', message: errorMessage(error) }))} />
      <View style={styles.save}>
        <PrimaryButton label={event ? '変更を保存' : '現場を記録'} onPress={() => void onSave()} busy={saving} />
        {event ? <TextButton label="この記録を削除" destructive onPress={() => void onDelete()} /> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: 14, gap: 8 },
  caption: { color: colors.muted, fontSize: 13 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  error: { color: colors.accentDark, fontSize: 12 },
  photos: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  photo: { width: 88, height: 88, borderRadius: 12 },
  save: { marginTop: 16 },
});
