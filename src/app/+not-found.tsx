import { router, Stack } from 'expo-router';

import { EmptyState, Screen } from '../components/ui';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'ページがありません' }} />
      <Screen>
        <EmptyState
          title="ページが見つかりません"
          body="ホームに戻ってください。"
          actionLabel="ホームへ"
          onAction={() => router.replace('/')}
        />
      </Screen>
    </>
  );
}
