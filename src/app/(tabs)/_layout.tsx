import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { View } from 'react-native';

import { RecordFab } from '../../components/RecordFab';
import { useMainOshi } from '../../store/Store';
import { colors, fontFamily } from '../../theme';

export default function TabsLayout() {
  const main = useMainOshi();
  const tint = main?.color ?? colors.accent;
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: tint,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: tint,
            borderTopWidth: 2,
          },
          tabBarLabelStyle: { fontFamily: fontFamily('medium'), fontSize: 11 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'ホーム',
            tabBarIcon: ({ color, size }) => <Ionicons name="home" color={typeof color === 'string' ? color : colors.muted} size={size} />,
          }}
        />
        <Tabs.Screen
          name="oshis"
          options={{
            title: '推し',
            tabBarIcon: ({ color, size }) => <Ionicons name="heart" color={typeof color === 'string' ? color : colors.muted} size={size} />,
          }}
        />
        <Tabs.Screen
          name="goods"
          options={{
            title: 'グッズ',
            tabBarIcon: ({ color, size }) => <Ionicons name="grid" color={typeof color === 'string' ? color : colors.muted} size={size} />,
          }}
        />
        <Tabs.Screen
          name="spending"
          options={{
            title: '支出',
            tabBarIcon: ({ color, size }) => <Ionicons name="pie-chart" color={typeof color === 'string' ? color : colors.muted} size={size} />,
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: '設定',
            tabBarIcon: ({ color, size }) => <Ionicons name="settings" color={typeof color === 'string' ? color : colors.muted} size={size} />,
          }}
        />
      </Tabs>
      <RecordFab />
    </View>
  );
}
