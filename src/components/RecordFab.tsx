import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { textOnColor } from '../domain/color';
import { useMainOshi, useStore } from '../store/Store';
import { colors } from '../theme';
import { useDialog } from './dialogs';
import { T } from './ui';

export function RecordFab() {
  const insets = useSafeAreaInsets();
  const { oshis } = useStore();
  const main = useMainOshi();
  const tint = main?.color ?? colors.accent;
  const fabColor = textOnColor(tint) === '#FFFFFF' ? tint : colors.accent;
  const dialog = useDialog();

  async function onPress() {
    if (oshis.length === 0) {
      const ok = await dialog.confirm({
        title: 'まず推しを登録しよう',
        message: '購入記録には推しが必要です。',
        confirmLabel: '推しを登録',
        cancelLabel: 'やめる',
      });
      if (ok) router.push('/oshi/new');
      return;
    }
    router.push('/purchase/new');
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="購入を記録"
      onPress={onPress}
      style={({ pressed }) => [styles.fab, { bottom: insets.bottom + 72, backgroundColor: fabColor }, pressed && styles.pressed]}
    >
      <Ionicons name="add" size={22} color={colors.white} />
      <T weight="bold" style={styles.label}>
        記録
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.accent,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 14,
    shadowColor: '#2A2422',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  pressed: { opacity: 0.85 },
  label: { color: colors.white, fontSize: 16 },
});
