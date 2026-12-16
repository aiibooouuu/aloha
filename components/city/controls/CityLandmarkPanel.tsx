import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { useTheme } from '@/contexts/theme-context';

import type { CityBuilding, CityBuildingKind } from '../CityTypes';

type Props = {
  building: CityBuilding;
  bottomOffset: number;
  /** Friends living in the estate (excluding the current user). */
  residentCount?: number;
  onClose: () => void;
};

const KIND_INFO: Record<CityBuildingKind, { emoji: string; blurb: string }> = {
  home: { emoji: '🏠', blurb: 'Your Blobtar lives here.' },
  gym: { emoji: '🏋️', blurb: 'Friends who are exercising gather outside.' },
  music: { emoji: '🎵', blurb: 'Friends making music hang around the entrance.' },
  garden: { emoji: '🌿', blurb: 'Friends relaxing in the garden show up here.' },
  square: { emoji: '⛲', blurb: 'Friends hanging out meet at the fountain.' },
  apartment: { emoji: '🏘️', blurb: 'Every friend has an apartment here.' },
};

export default function CityLandmarkPanel({ building, bottomOffset, residentCount, onClose }: Props) {
  const { tokens } = useTheme();
  const info = KIND_INFO[building.kind];

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(140)}
      style={[styles.panel, { bottom: bottomOffset, backgroundColor: tokens.surface }]}
    >
      <View style={styles.row}>
        <Text style={styles.emoji}>{info.emoji}</Text>
        <View style={styles.text}>
          <Text style={[styles.name, { color: tokens.textPrimary }]}>{building.name}</Text>
          <Text style={[styles.subtitle, { color: tokens.textPrimary }]}>{building.subtitle}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" style={styles.close}>
          <Text style={[styles.closeText, { color: tokens.textPrimary }]}>✕</Text>
        </Pressable>
      </View>

      <Text style={[styles.blurb, { color: tokens.textPrimary }]}>{info.blurb}</Text>
      {building.kind === 'apartment' && residentCount !== undefined && (
        <Text style={styles.count}>
          {residentCount === 0
            ? 'No friends have moved in yet'
            : `${residentCount} friend${residentCount === 1 ? '' : 's'} live here`}
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 24,
    padding: 16,
    gap: 8,
    elevation: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emoji: { fontSize: 30 },
  text: { flex: 1 },
  name: { fontSize: 18, fontWeight: '700' },
  subtitle: { fontSize: 13, opacity: 0.7 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 18, fontWeight: '600' },
  blurb: { fontSize: 13, opacity: 0.8 },
  count: { fontSize: 13, fontWeight: '700', color: '#F2A65A' },
});