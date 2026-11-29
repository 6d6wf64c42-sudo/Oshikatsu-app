import { Stack, useLocalSearchParams } from 'expo-router';

import { EventForm } from '../../../components/EventForm';
import { Screen, T } from '../../../components/ui';
import { useStore } from '../../../store/Store';
import { singleParam } from '../../../utils';

export default function EditEventScreen() {
  const id = singleParam(useLocalSearchParams<{ id?: string | string[] }>().id);
  const { events } = useStore();
  const event = events.find((item) => item.id === id);
  if (!event) {
    return (
      <Screen>
        <T>現場の記録が見つかりません。</T>
      </Screen>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: '現場を編集' }} />
      <EventForm event={event} />
    </>
  );
}
