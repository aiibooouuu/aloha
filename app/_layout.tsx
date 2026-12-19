
import { useEffect } from 'react';
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider as NavigationThemeProvider,
} from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from '@expo-google-fonts/plus-jakarta-sans';
import {
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';

import { IndieFlower_400Regular } from '@expo-google-fonts/indie-flower';
import { Isometra_400Regular } from '@expo-google-fonts/isometra';
import * as SplashScreen from 'expo-splash-screen';
import 'react-native-reanimated';

import { AddActionProvider } from '@/contexts/AddActionContext';
import {
  ThemeProvider as AppThemeProvider,
  useTheme,
} from '@/contexts/theme-context';
import { NotificationProvider } from '@/contexts/notification-context';
import FloatingNotificationToast from '@/components/FloatingNotificationToast';
import OnboardingGate from '@/components/onboarding/OnboardingGate';

import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
    IndieFlower_400Regular,
    Isometra_400Regular,
  });

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);


  if (!fontsLoaded) {
    return null;
  }

return (
  <SafeAreaProvider>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppThemeProvider>
        <NotificationProvider>
          <AddActionProvider>
            <NavigationRoot />
          </AddActionProvider>
        </NotificationProvider>
      </AppThemeProvider>
    </GestureHandlerRootView>
  </SafeAreaProvider>
);
}

function NavigationRoot() {
  const { mode, tokens } = useTheme();

  const navigationTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      primary: tokens.action,
      background: tokens.bg,
      card: tokens.surface,
      text: tokens.textPrimary,
      border: tokens.borderMuted,
      notification: tokens.notify,
    },
  };

  return (
    <NavigationThemeProvider value={navigationTheme}>
      {/*
        The gate decides what a user sees:
          new user                 -> intro slides, nickname, tour
          profile, tour not done   -> tour only
          profile + tour done      -> the app below
      */}
      <OnboardingGate>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: tokens.bg,
            },
          }}
        >
          <Stack.Screen
            name="(tabs)"
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="backup"
            options={{
              headerShown: false,
              presentation: 'card',
            }}
          />
          <Stack.Screen
            name="modal"
            options={{
              presentation: 'modal',
              headerShown: false,
            }}
          />
        </Stack>

        <FloatingNotificationToast />
      </OnboardingGate>

      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    </NavigationThemeProvider>
  );
}
