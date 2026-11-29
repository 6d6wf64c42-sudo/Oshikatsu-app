import { Stack, useLocalSearchParams } from 'expo-router';

import { EventForm } from '../../components/EventForm';
import { singleParam } from '../../utils';

export default function NewEventScreen() {
  const params = useLocalSearchParams<{ oshiId?: string | string[] }>();
  return (
    <>
      <Stack.Screen options={{ title: '現場を記録' }} />
      <EventForm initialOshiId={singleParam(params.oshiId)} />
    </>
  );
}
