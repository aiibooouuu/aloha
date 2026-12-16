import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CityCameraContext, useCityCamera } from './hooks/useCityCamera';
import { useTheme } from '@/contexts/theme-context';

type Props = {
  children: ReactNode;
};

/**
 * Owns the camera. Children (the Skia landscape) read the camera through
 * context and apply it inside the canvas, so zooming stays sharp.
 */
export default function CityCamera({ children }: Props) {
  const { api, gesture, onLayout, zoomIn, zoomOut, fitCity } = useCityCamera();
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.viewport} onLayout={onLayout}>
      <GestureDetector gesture={gesture}>
        <View style={styles.world} collapsable={false}>
          <CityCameraContext.Provider value={api}>{children}</CityCameraContext.Provider>
        </View>
      </GestureDetector>

      <View style={[styles.controls, { top: insets.top + 12 }]}>
        <Pressable
          onPress={zoomIn}
          style={[styles.controlButton, { backgroundColor: tokens.surface }]}
          accessibilityLabel="Zoom in"
        >
          <Text style={[styles.controlText, { color: tokens.textPrimary }]}>+</Text>
        </Pressable>

        <Pressable
          onPress={zoomOut}
          style={[styles.controlButton, { backgroundColor: tokens.surface }]}
          accessibilityLabel="Zoom out"
        >
          <Text style={[styles.controlText, { color: tokens.textPrimary }]}>−</Text>
        </Pressable>

        <Pressable
          onPress={fitCity}
          style={[styles.fitButton, { backgroundColor: tokens.surface }]}
          accessibilityLabel="Fit city to screen"
        >
          <Text style={[styles.fitText, { color: tokens.textPrimary }]}>Fit city</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, width: '100%', overflow: 'hidden' },
  world: { flex: 1, width: '100%', height: '100%' },
  controls: {
    position: 'absolute',
    right: 16,
    top: 18,
    gap: 10,
    alignItems: 'center',
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
  controlText: { fontSize: 26, fontWeight: '600', lineHeight: 30 },
  fitButton: {
    minWidth: 70,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    alignItems: 'center',
    elevation: 5,
  },
  fitText: { fontSize: 11, fontWeight: '700' },
});