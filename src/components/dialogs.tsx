import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { colors, fontFamily } from '../theme';
import { T } from './ui';

type AlertOptions = { title: string; message?: string };
type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type DialogRequest =
  | (AlertOptions & { kind: 'alert'; resolve: () => void })
  | (ConfirmOptions & { kind: 'confirm'; resolve: (value: boolean) => void });

type DialogApi = {
  alert: (options: AlertOptions) => Promise<void>;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const DialogContext = createContext<DialogApi | null>(null);

export function DialogProvider({ children }: { children: ReactNode }) {
  const queueRef = useRef<DialogRequest[]>([]);
  const currentRef = useRef<DialogRequest | null>(null);
  const [current, setCurrent] = useState<DialogRequest | null>(null);

  const showNext = useCallback((request?: DialogRequest) => {
    const next = request ?? queueRef.current.shift() ?? null;
    currentRef.current = next;
    setCurrent(next);
  }, []);

  const enqueue = useCallback(
    (request: DialogRequest) => {
      if (currentRef.current) {
        queueRef.current.push(request);
        return;
      }
      showNext(request);
    },
    [showNext],
  );

  const api = useMemo<DialogApi>(
    () => ({
      alert: (options) =>
        new Promise((resolve) => {
          enqueue({ kind: 'alert', ...options, resolve });
        }),
      confirm: (options) =>
        new Promise((resolve) => {
          enqueue({ kind: 'confirm', ...options, resolve });
        }),
    }),
    [enqueue],
  );

  const close = (result?: boolean) => {
    const active = currentRef.current;
    if (!active) return;
    if (active.kind === 'alert') active.resolve();
    else active.resolve(result ?? false);
    showNext();
  };

  return (
    <DialogContext.Provider value={api}>
      {children}
      <Modal visible={current !== null} transparent animationType="fade" onRequestClose={() => close(false)}>
        <View style={styles.backdrop}>
          <View style={styles.card}>
            <T weight="display" style={styles.title}>
              {current?.title}
            </T>
            {current?.message ? <T style={styles.message}>{current.message}</T> : null}
            <View style={styles.actions}>
              {current?.kind === 'confirm' ? (
                <Pressable style={styles.secondary} onPress={() => close(false)} accessibilityRole="button">
                  <T weight="medium">{current.cancelLabel ?? 'キャンセル'}</T>
                </Pressable>
              ) : null}
              <Pressable
                style={[styles.primary, current?.kind === 'confirm' && current.destructive && styles.danger]}
                onPress={() => close(true)}
                accessibilityRole="button"
              >
                <T weight="medium" style={styles.primaryText}>
                  {current?.kind === 'confirm' ? (current.confirmLabel ?? 'OK') : 'わかった'}
                </T>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogApi {
  const value = useContext(DialogContext);
  if (!value) throw new Error('ダイアログが初期化されていません');
  return value;
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(36, 28, 26, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    gap: 12,
  },
  title: {
    fontSize: 20,
  },
  message: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 8,
  },
  secondary: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  primary: {
    backgroundColor: colors.accent,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
  },
  danger: {
    backgroundColor: colors.accentDark,
  },
  primaryText: {
    color: colors.white,
    fontFamily: fontFamily('medium'),
  },
});
