import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useDialog } from '../../components/dialogs';
import { EmptyState, LocalImage, PrimaryButton, Screen, SecondaryButton, T } from '../../components/ui';
import { formatLongDate, todayISODate } from '../../domain/dates';
import { TICKET_STATUS_LABEL, shouldPromptAttended } from '../../domain/fan';
import { formatYen } from '../../domain/money';
import { openExternalUrl } from '../../files/links';
import { useStore } from '../../store/Store';
import { colors } from '../../theme';
import { errorMessage, singleParam } from '../../utils';

export default function EventDetailScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = singleParam(params.id);
  const { events, oshis, purchases, saveEvent } = useStore();
  const dialog = useDialog();
  const event = events.find((item) => item.id === id);
  const oshi = oshis.find((item) => item.id === event?.oshiId);
  const linked = purchases.filter((item) => item.eventId === id);
  const asked = useRef(false);

  useEffect(() => {
    if (!event || asked.current || !shouldPromptAttended(event, todayISODate())) return;
    asked.current = true;
    void (async () => {
      const yes = await dialog.confirm({
        title: '参戦したにしますか？',
        message: `「${event.title}」の開催日を過ぎています。`,
        confirmLabel: '参戦した',
        cancelLabel: 'まだ変えない',
      });
      await saveEvent({
        ...event,
        ticketStatus: yes ? 'attended' : event.ticketStatus,
        attendancePrompted: true,
      });
    })();
  }, [dialog, event, saveEvent]);

  if (!event) {
    return (
      <Screen>
        <EmptyState title="現場の記録が見つかりません" body="削除されたか、まだ読み込めていません。" />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '現場' }} />
      <Screen background={oshi ? undefined : colors.bg}>
        <T style={styles.kicker}>{TICKET_STATUS_LABEL[event.ticketStatus]}</T>
        <T weight="display" style={styles.title}>{event.title}</T>
        <T>{formatLongDate(event.date)}</T>
        {oshi ? <T style={styles.muted}>{oshi.name}</T> : null}
        {event.venue ? <T>会場 {event.venue}</T> : null}
        {event.seat ? <T>座席 {event.seat}</T> : null}
        {event.memo ? <T style={styles.memo}>{event.memo}</T> : null}
        <View style={styles.photos}>
          {event.photoPaths.map((path) => (
            <LocalImage key={path} path={path} style={styles.photo} label={event.title} />
          ))}
        </View>
        {event.ticketUrl ? (
          <SecondaryButton
            label="チケットページを開く"
            onPress={() => void openExternalUrl(event.ticketUrl ?? '').catch((error) => dialog.alert({ title: 'ページを開けませんでした', message: errorMessage(error) }))}
          />
        ) : null}
        <View style={styles.block}>
          <T weight="display" style={styles.section}>チケットの状態</T>
          <View style={styles.wrap}>
            {(Object.keys(TICKET_STATUS_LABEL) as Array<keyof typeof TICKET_STATUS_LABEL>).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                onPress={() => void saveEvent({ ...event, ticketStatus: key })}
                style={[styles.chip, event.ticketStatus === key && styles.chipOn]}
              >
                <T style={{ color: event.ticketStatus === key ? colors.white : colors.ink, fontSize: 13 }}>{TICKET_STATUS_LABEL[key]}</T>
              </Pressable>
            ))}
          </View>
        </View>
        <T weight="display" style={styles.section}>この現場の支払い</T>
        {linked.length === 0 ? <T style={styles.muted}>まだありません。</T> : linked.map((item) => (
          <T key={item.id}>{item.productName} {formatYen(item.amount)}</T>
        ))}
        <View style={styles.actions}>
          <PrimaryButton
            label="チケット代を記録"
            onPress={() => router.push({ pathname: '/purchase/new', params: { eventId: event.id, category: 'ticket', oshiId: event.oshiId } })}
          />
          <SecondaryButton label="内容を編集" onPress={() => router.push({ pathname: '/event/[id]/edit', params: { id: event.id } })} />
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  kicker: { color: colors.muted },
  title: { fontSize: 30, marginBottom: 6 },
  muted: { color: colors.muted, lineHeight: 20 },
  memo: { marginTop: 8, lineHeight: 22 },
  photos: { flexDirection: 'row', gap: 8, marginVertical: 12 },
  photo: { width: 96, height: 96, borderRadius: 12 },
  block: { marginTop: 16, gap: 8 },
  section: { fontSize: 18, marginTop: 18, marginBottom: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  actions: { marginTop: 16, gap: 10 },
});
