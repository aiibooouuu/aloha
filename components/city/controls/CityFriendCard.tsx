import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import BlobatarAvatar from '@/components/BlobatarAvatar';
import { useTheme } from '@/contexts/theme-context';

import type { CityGesture, CityResident } from '../CityTypes';
import { getActivity, getMood } from '../data/cityActivities';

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
      style={[styles.card, { bottom: bottomOffset, backgroundColor: tokens.surface }]}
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
          <View style={styles.chip}>
            <Text style={styles.chipText}>{mood.emoji} {mood.label}</Text>
          </View>
        )}
        {activity && (
          <View style={styles.chip}>
            <Text style={styles.chipText}>{activity.emoji} {activity.label}</Text>
          </View>
        )}
        {!mood && !activity && (
          <Text style={[styles.secondary, { color: tokens.textPrimary }]}>No mood shared right now</Text>
        )}
      </View>

      <Text style={[styles.secondary, { color: tokens.textPrimary }]}>🏘️ {home}</Text>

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
              <Text style={styles.gestureLabel}>{g.label}</Text>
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
  secondary: { fontSize: 13, opacity: 0.7 },
  close: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontSize: 18, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(242,166,90,0.22)',
  },
  chipText: { fontSize: 13, fontWeight: '600', color: '#F2A65A' },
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
  gestureLabel: { fontSize: 11, fontWeight: '700', color: '#F2A65A', marginTop: 2 },
  hint: { fontSize: 11, opacity: 0.5, textAlign: 'center' },
});