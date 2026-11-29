import { Stack, useLocalSearchParams } from 'expo-router';

import { PurchaseForm } from '../../components/PurchaseForm';
import { useStore } from '../../store/Store';
import { singleParam } from '../../utils';

export default function NewPurchaseScreen() {
  const params = useLocalSearchParams<{ from?: string | string[] }>();
  const from = singleParam(params.from);
  const { purchases } = useStore();
  const prefill = from ? purchases.find((item) => item.id === from) : undefined;

  return (
    <>
      <Stack.Screen options={{ title: prefill ? '再購入を記録' : '購入を記録' }} />
      <PurchaseForm prefill={prefill} />
    </>
  );
}
