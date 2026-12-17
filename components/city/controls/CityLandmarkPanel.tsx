import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { X } from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import { fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';

import type { CityBuilding, CityBuildingKind } from '../CityTypes';
import { PixelBuildingIcon } from './CityPresenceIcons';

type Props = {
  building: CityBuilding;
  bottomOffset: number;
  /** Friends living in the estate (excluding the current user). */
  residentCount?: number;
  onClose: () => void;
};

const KIND_INFO: Record<CityBuildingKind, { blurb: string; zone: string }> = {
  home: { blurb: 'Your Blobtar lives here.', zone: 'RESIDENTIAL' },
  gym: { blurb: 'Friends who are exercising gather outside.', zone: 'ACTIVITY' },
  music: { blurb: 'Friends making music hang around the entrance.', zone: 'ACTIVITY' },
  garden: { blurb: 'Friends relaxing in the garden show up here.', zone: 'QUIET' },
  square: { blurb: 'Friends hanging out meet at the fountain.', zone: 'COMMUNITY' },
  apartment: { blurb: 'Every friend has an apartment here.', zone: 'RESIDENTIAL' },
  cafe: { blurb: 'A cosy spot for coffee and outdoor chats.', zone: 'COMMUNITY' },
  library: { blurb: 'A calm space for reading and study.', zone: 'QUIET' },
  market: { blurb: 'Fresh produce, crates, and neighbourhood stalls.', zone: 'COMMUNITY' },
  transit: { blurb: 'Connects the different corners of Aloha City.', zone: 'TRANSPORT' },
  playground: { blurb: 'Swings, slide, and sandbox for neighbourhood fun.', zone: 'ACTIVITY' },
  civic: { blurb: 'A civic landmark anchoring the neighbourhood.', zone: 'COMMUNITY' },
  shop: { blurb: 'A local storefront run by the neighbourhood.', zone: 'COMMUNITY' },
  landmark: { blurb: 'An iconic Aloha City landmark.', zone: 'COMMUNITY' },
};

export default function CityLandmarkPanel({
  building,
  bottomOffset,
  residentCount,
  onClose,
}: Props) {
  const { tokens } = useTheme();
  const info = KIND_INFO[building.kind];
  const wellBg = adjustColor(tokens.surface, -5);

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(140)}
      style={[
        styles.panel,
        {
          bottom: bottomOffset,
          backgroundColor: tokens.surface,
          borderColor: tokens.borderMuted,
        },
      ]}
    >
      <View style={styles.row}>
        <View style={[styles.iconBox, { backgroundColor: wellBg, borderColor: tokens.borderMuted }]}>
          <PixelBuildingIcon kind={building.kind} size={24} color={tokens.textPrimary} />
        </View>
        <View style={styles.text}>
          <Text style={[styles.zone, { color: tokens.highlight, fontFamily: fonts.bold }]}>
            {info.zone}
          </Text>
          <Text style={[styles.name, { color: tokens.textPrimary, fontFamily: fonts.bold }]}>
            {building.name}
          </Text>
          <Text style={[styles.subtitle, { color: tokens.borderMuted, fontFamily: fonts.medium }]}>
            {building.subtitle}
          </Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12} accessibilityLabel="Close" style={styles.close}>
          <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
        </Pressable>
      </View>

      <Text style={[styles.blurb, { color: tokens.textPrimary, fontFamily: fonts.medium }]}>
        {building.description ?? info.blurb}
      </Text>

      {building.kind === 'apartment' && residentCount !== undefined && (
        <Text style={[styles.count, { color: tokens.action, fontFamily: fonts.bold }]}>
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
    borderWidth: 1,
    padding: 16,
    gap: 10,
    elevation: 10,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  zone: { fontSize: 9.5, letterSpacing: 1.2 },
  name: { fontSize: 18, marginTop: 1 },
  subtitle: { fontSize: 12.5, marginTop: 1 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  blurb: { fontSize: 13, lineHeight: 18, opacity: 0.88 },
  count: { fontSize: 13 },
});
