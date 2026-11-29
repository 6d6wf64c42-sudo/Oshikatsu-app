import { Stack } from 'expo-router';

import { OshiForm } from '../../components/OshiForm';

export default function NewOshiScreen() {
  return (
    <>
      <Stack.Screen options={{ title: '推しを登録' }} />
      <OshiForm />
    </>
  );
}
