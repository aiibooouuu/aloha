// +not-found.tsx
import React from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';

import { useTheme } from '@/contexts/theme-context';
import { ThemeTokens } from '@/constants/theme';

export default function NotFoundScreen() {
  const { tokens } = useTheme();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.eyebrow}>ALOHA</Text>

        <View style={styles.content}>
          <Text style={styles.code}>404</Text>
          <Text style={styles.title}>This space doesn't exist.</Text>
          <Text style={styles.description}>
            The page you're looking for may have moved or may not be
            available yet.
          </Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Return home"
            onPress={() => router.replace('/')}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          >
            <Text style={styles.buttonText}>Back to Home</Text>
          </Pressable>
        </View>

        <Text style={styles.footer}>Aloha · Your space, your circle.</Text>
      </View>
    </SafeAreaView>
  );
}

function createStyles(t: ThemeTokens) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: t.bg },
    container: { flex: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 28 },
    eyebrow: { color: t.action, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
    content: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      maxWidth: 380,
      alignSelf: 'center',
    },
    code: {
      color: t.highlight,
      fontSize: 72,
      fontWeight: '800',
      letterSpacing: -3,
      marginBottom: 8,
    },
    title: {
      color: t.textPrimary,
      fontSize: 26,
      fontWeight: '700',
      textAlign: 'center',
      marginBottom: 12,
    },
    description: {
      color: t.highlight,
      fontSize: 15,
      lineHeight: 23,
      textAlign: 'center',
      marginBottom: 28,
    },
    button: {
      minHeight: 48,
      paddingHorizontal: 24,
      borderRadius: 24,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.action,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.35,
      shadowRadius: 16,
      elevation: 4,
    },
    buttonPressed: { opacity: 0.85 },
    buttonText: { color: t.textPrimary, fontSize: 14, fontWeight: '700' },
    footer: { color: t.borderMuted, fontSize: 12, textAlign: 'center' },
  });
}