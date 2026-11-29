import { Stack, useLocalSearchParams } from 'expo-router';

import { OshiForm } from '../../../components/OshiForm';
import { EmptyState, Screen } from '../../../components/ui';
import { useStore } from '../../../store/Store';
import { singleParam } from '../../../utils';

export default function EditOshiScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = singleParam(params.id);
  const { oshis } = useStore();
  const oshi = oshis.find((item) => item.id === id);

  if (!oshi) {
    return (
      <Screen>
        <EmptyState title="推しが見つかりません" body="削除されたか、まだ読み込めていません。" />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '推しを編集' }} />
      <OshiForm oshi={oshi} />
    </>
  );
}
