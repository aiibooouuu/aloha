import React from 'react';
import { Tabs } from 'expo-router';
import CapsuleTabBar from '@/components/CapsuleTabBar';
import { useTheme } from '@/contexts/theme-context';
import { FriendsManagementProvider } from '@/contexts/friends-management-context';

export default function TabLayout() {
  const { tokens } = useTheme();

  return (
    <FriendsManagementProvider>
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
        <Tabs.Screen name="friends" options={{ title: 'City' }} />
        <Tabs.Screen
          name="city"
          options={{
            href: null,
            title: 'City',
          }}
        />
        <Tabs.Screen name="plan" options={{ title: 'Calendar' }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      </Tabs>
    </FriendsManagementProvider>
  );
}
