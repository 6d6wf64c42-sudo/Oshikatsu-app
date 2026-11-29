import { Stack, useLocalSearchParams } from 'expo-router';

import { AnniversaryForm } from '../../components/AnniversaryForm';
import { Screen, T } from '../../components/ui';
import { useStore } from '../../store/Store';
import { singleParam } from '../../utils';

export default function EditAnniversaryScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = singleParam(params.id);
  const { anniversaries } = useStore();
  const anniversary = anniversaries.find((item) => item.id === id);

  if (!anniversary) {
    return (
      <Screen>
        <T>記念日が見つかりません。</T>
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '記念日を編集' }} />
      <AnniversaryForm oshiId={anniversary.oshiId} anniversary={anniversary} />
    </>
  );
}
