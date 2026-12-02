import React from 'react';
import { Tabs } from 'expo-router';

import CapsuleTabBar from '@/components/CapsuleTabBar';
import { useTheme } from '@/contexts/theme-context';

export default function TabLayout() {
  const { tokens } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <CapsuleTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: {
          backgroundColor: tokens.bg,
        },
        animation: 'shift',
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="friends" options={{ title: 'Friends' }} />
      <Tabs.Screen name="plan" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
    </Tabs>
  );
}