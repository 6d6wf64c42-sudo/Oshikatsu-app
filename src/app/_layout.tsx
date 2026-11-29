import { NotoSansJP_400Regular, NotoSansJP_500Medium, NotoSansJP_700Bold } from '@expo-google-fonts/noto-sans-jp';
import { ZenMaruGothic_500Medium, ZenMaruGothic_700Bold } from '@expo-google-fonts/zen-maru-gothic';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { DialogProvider } from '../components/dialogs';
import { getDatabase } from '../db/database';
import { StoreProvider, useStore } from '../store/Store';
import { colors, fontFamily, setCustomFontsEnabled } from '../theme';
import { errorMessage } from '../utils';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    NotoSansJP_400Regular,
    NotoSansJP_500Medium,
    NotoSansJP_700Bold,
    ZenMaruGothic_500Medium,
    ZenMaruGothic_700Bold,
  });
  const [dbState, setDbState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [dbMessage, setDbMessage] = useState('');

  useEffect(() => {
    if (fontError) setCustomFontsEnabled(false);
  }, [fontError]);

  useEffect(() => {
    getDatabase()
      .then(() => setDbState('ready'))
      .catch((error: unknown) => {
        setDbMessage(errorMessage(error));
        setDbState('error');
      });
  }, []);

  if (dbState === 'error') return <BootScreen message={dbMessage} />;
  if ((!fontsLoaded && !fontError) || dbState !== 'ready') return <BootScreen />;

  return (
    <AppErrorBoundary>
      <StoreProvider>
        <DialogProvider>
          <View style={styles.frame}>
            <View style={styles.phone}>
              <StatusBar style="dark" />
              <ReadyGate>
                <Stack
                  screenOptions={{
                    headerStyle: { backgroundColor: colors.bg },
                    headerShadowVisible: false,
                    headerTintColor: colors.ink,
                    headerTitleStyle: { fontFamily: fontFamily('medium'), fontSize: 17, color: colors.ink },
                    contentStyle: { backgroundColor: colors.bg },
                    headerBackButtonDisplayMode: 'minimal',
                  }}
                >
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                </Stack>
              </ReadyGate>
            </View>
          </View>
        </DialogProvider>
      </StoreProvider>
    </AppErrorBoundary>
  );
}

function ReadyGate({ children }: { children: ReactNode }) {
  const { ready, error } = useStore();
  if (!ready) return <BootScreen />;
  if (error) return <BootScreen message={error} />;
  return children;
}

function BootScreen({ message }: { message?: string }) {
  return (
    <View style={styles.boot}>
      <View style={styles.mark}>
        <Text style={styles.markText}>推</Text>
      </View>
      <Text style={styles.bootTitle}>推し帳</Text>
      {message ? <Text style={styles.bootMessage}>{message}</Text> : <ActivityIndicator color={colors.accent} />}
    </View>
  );
}

class AppErrorBoundary extends React.Component<{ children: ReactNode }, { message: string | null }> {
  state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { message: errorMessage(error) };
  }

  render() {
    if (this.state.message) return <BootScreen message={this.state.message} />;
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: colors.frame, alignItems: 'center' },
  phone: { flex: 1, width: '100%', maxWidth: 480, backgroundColor: colors.bg },
  boot: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  mark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { color: colors.accent, fontSize: 32, fontWeight: '700' },
  bootTitle: { fontSize: 28, color: colors.ink, fontWeight: '700' },
  bootMessage: { color: colors.muted, textAlign: 'center', lineHeight: 22 },
});
