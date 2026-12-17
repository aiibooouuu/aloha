import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import BlobatarAvatar from '@/components/BlobatarAvatar';
import { useTheme } from '@/contexts/theme-context';

import type { CityGesture, CityResident } from '../CityTypes';
import { getActivity, getMood } from '../data/cityActivities';
import { MoodBlobatar, PixelActivityIcon } from './CityPresenceIcons';

type Props = {
  resident: CityResident;
  /** Distance from the bottom of the screen, to sit above the tab bar. */
  bottomOffset: number;
  onClose: () => void;
  /** Gestures stay disabled until the transport feature exists. */
  onGesture?: (resident: CityResident, gesture: CityGesture) => void;
};

const GESTURES: { id: CityGesture; label: string; emoji: string }[] = [
  { id: 'wave', label: 'Wave', emoji: '👋' },
  { id: 'cheer', label: 'Cheer', emoji: '🎉' },
  { id: 'flowers', label: 'Flowers', emoji: '💐' },
];

export default function CityFriendCard({ resident, bottomOffset, onClose, onGesture }: Props) {
  const { tokens } = useTheme();
  const mood = getMood(resident.mood);
  const activity = getActivity(resident.action);
  const canGesture = !!onGesture && !resident.isCurrentUser;

  const statusText = resident.isCurrentUser ? 'You' : resident.online ? 'Online' : 'Offline';
  const statusColor = resident.isCurrentUser ? '#7BC17E' : resident.online ? '#4CAF50' : '#9AA0A6';
  const home =
    resident.isCurrentUser || resident.houseIndex === undefined
      ? 'Home'
      : `Residential Estate · Apartment ${resident.houseIndex + 1}`;

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(140)}
      style={[styles.card, { bottom: bottomOffset, backgroundColor: tokens.surface, borderColor: tokens.borderMuted }]}
    >
      <View style={styles.header}>
        <View style={styles.avatar}>
          <BlobatarAvatar name={resident.avatarSeed} size={52} background />
        </View>

        <View style={styles.headerText}>
          <Text style={[styles.name, { color: tokens.textPrimary }]} numberOfLines={1}>
            {resident.isCurrentUser ? `${resident.name} (you)` : resident.name}
          </Text>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
            <Text style={[styles.secondary, { color: tokens.textPrimary }]}>{statusText}</Text>
          </View>
        </View>

        <Pressable
          onPress={onClose}
          hitSlop={12}
          accessibilityLabel="Close profile"
          style={styles.close}
        >
          <Text style={[styles.closeText, { color: tokens.textPrimary }]}>✕</Text>
        </Pressable>
      </View>

      <View style={styles.chips}>
        {mood && (
          <View style={[styles.chip, { backgroundColor: 'rgba(242,166,90,0.18)' }]}>
            <MoodBlobatar mood={mood} size={18} />
            <Text style={[styles.chipText, { color: tokens.action }]}>{mood.label}</Text>
          </View>
        )}
        {activity && (
          <View style={[styles.chip, { backgroundColor: 'rgba(242,166,90,0.18)' }]}>
            <PixelActivityIcon id={activity.id} size={14} color={tokens.action} />
            <Text style={[styles.chipText, { color: tokens.action }]}>{activity.label}</Text>
          </View>
        )}
        {!mood && !activity && (
          <Text style={[styles.secondary, { color: tokens.textPrimary }]}>No mood shared right now</Text>
        )}
      </View>

      <View style={styles.homeRow}>
        <PixelActivityIcon id={resident.isCurrentUser ? 'home' : 'apartment'} size={14} color={tokens.borderMuted} />
        <Text style={[styles.secondary, { color: tokens.textPrimary }]}>{home}</Text>
      </View>

      {!resident.isCurrentUser && (
        <View style={styles.gestures}>
          {GESTURES.map((g) => (
            <Pressable
              key={g.id}
              disabled={!canGesture}
              onPress={() => onGesture?.(resident, g.id)}
              accessibilityLabel={g.label}
              style={[styles.gesture, !canGesture && styles.gestureDisabled]}
            >
              <Text style={styles.gestureEmoji}>{g.emoji}</Text>
              <Text style={[styles.gestureLabel, { color: tokens.action }]}>{g.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {!resident.isCurrentUser && !canGesture && (
        <Text style={[styles.hint, { color: tokens.textPrimary }]}>Gestures unlock soon</Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 10,
    elevation: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  headerText: { flex: 1, gap: 2 },
  name: { fontSize: 18, fontWeight: '700' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 9, height: 9, borderRadius: 5 },
  secondary: { fontSize: 13, opacity: 0.72 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 18, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  chipText: { fontSize: 13, fontWeight: '600' },
  homeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gestures: { flexDirection: 'row', gap: 10, marginTop: 2 },
  gesture: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  gestureDisabled: { opacity: 0.4 },
  gestureEmoji: { fontSize: 22 },
  gestureLabel: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  hint: { fontSize: 11, opacity: 0.5, textAlign: 'center' },
});
