// two.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/contexts/theme-context';
import { ThemeTokens } from '@/constants/theme';

export default function TwoScreen() {
  const { tokens } = useTheme();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <Text style={styles.eyebrow}>ALOHA</Text>

        <View style={styles.content}>
          <Text style={styles.title}>Coming soon</Text>
          <Text style={styles.description}>
            This screen is reserved for future Aloha functionality.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

function createStyles(t: ThemeTokens) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: t.bg },
    container: { flex: 1, paddingHorizontal: 24, paddingTop: 24 },
    eyebrow: { color: t.action, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
    content: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    title: { color: t.textPrimary, fontSize: 26, fontWeight: '700', marginBottom: 10 },
    description: {
      maxWidth: 320,
      color: t.highlight,
      fontSize: 15,
      lineHeight: 23,
      textAlign: 'center',
    },
  });
}