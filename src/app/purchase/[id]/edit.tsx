import { Stack, useLocalSearchParams } from 'expo-router';

import { PurchaseForm } from '../../../components/PurchaseForm';
import { EmptyState, Screen } from '../../../components/ui';
import { useStore } from '../../../store/Store';
import { singleParam } from '../../../utils';

export default function EditPurchaseScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = singleParam(params.id);
  const { purchases } = useStore();
  const purchase = purchases.find((item) => item.id === id);

  if (!purchase) {
    return (
      <Screen>
        <EmptyState title="記録が見つかりません" body="削除されたか、まだ読み込めていません。" />
      </Screen>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: '記録を編集' }} />
      <PurchaseForm purchase={purchase} />
    </>
  );
}
