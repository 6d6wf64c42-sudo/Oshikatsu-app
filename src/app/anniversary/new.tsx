import { Stack, useLocalSearchParams } from 'expo-router';

import { AnniversaryForm } from '../../components/AnniversaryForm';
import { singleParam } from '../../utils';

export default function NewAnniversaryScreen() {
  const params = useLocalSearchParams<{ oshiId?: string | string[] }>();
  const oshiId = singleParam(params.oshiId) ?? '';
  return (
    <>
      <Stack.Screen options={{ title: '記念日を登録' }} />
      <AnniversaryForm oshiId={oshiId} />
    </>
  );
}
