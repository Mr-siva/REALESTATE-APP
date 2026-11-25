import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '@/lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;
const icon =
  (name: IconName) =>
  ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.goldDeep,
        tabBarInactiveTintColor: colors.slate,
        tabBarStyle: { backgroundColor: colors.white, borderTopColor: colors.hair },
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.navy,
        headerTitleStyle: { fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.surface },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', headerShown: false, tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="properties" options={{ title: 'Properties', tabBarIcon: icon('business-outline') }} />
      <Tabs.Screen name="shortlist" options={{ title: 'Shortlist', tabBarIcon: icon('heart-outline') }} />
      <Tabs.Screen name="account" options={{ title: 'Portal', tabBarIcon: icon('person-circle-outline') }} />
    </Tabs>
  );
}
