import { Stack, useLocalSearchParams } from 'expo-router';

import { PurchaseForm } from '../../components/PurchaseForm';
import { useStore } from '../../store/Store';
import { singleParam } from '../../utils';

export default function NewPurchaseScreen() {
  const params = useLocalSearchParams<{ from?: string | string[]; eventId?: string | string[]; category?: string | string[]; oshiId?: string | string[] }>();
  const from = singleParam(params.from);
  const eventId = singleParam(params.eventId) ?? null;
  const category = singleParam(params.category);
  const { purchases } = useStore();
  const prefill = from ? purchases.find((item) => item.id === from) : undefined;

  return (
    <>
      <Stack.Screen options={{ title: eventId ? 'チケット代を記録' : prefill ? '再購入を記録' : '購入を記録' }} />
      <PurchaseForm
        prefill={prefill}
        linkedEventId={eventId}
        initialCategory={category === 'ticket' || category === 'travel' || category === 'other' || category === 'goods' ? category : 'goods'}
      />
    </>
  );
}
