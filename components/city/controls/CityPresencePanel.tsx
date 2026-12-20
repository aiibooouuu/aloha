import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { X } from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import { fonts } from '@/constants/theme';
import { adjustColor } from '@/components/ClaySurface';
import type { LocalPresence } from '@/services/cityPresence';

import { ACTIVITIES, MOODS, getActivity, getMood } from '../data/cityActivities';
import { MoodBlobatar, PixelActivityIcon } from './CityPresenceIcons';

type Props = {
  presence: LocalPresence | null;
  /** Distance from the bottom of the screen, to sit above the tab bar. */
  bottomOffset: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Hide the launcher while another card is open. */
  hideLauncher?: boolean;
  onSelectMood: (id: string) => void;
  onSelectAction: (id: string) => void;
  onReset: () => void;
  /** Whether presence is shared (encrypted) with friends. */
  sharing: boolean;
  onSharingChange: (enabled: boolean) => void;
};

export default function CityPresencePanel({
  presence,
  bottomOffset,
  open,
  onOpenChange,
  hideLauncher,
  onSelectMood,
  onSelectAction,
  onReset,
  sharing,
  onSharingChange,
}: Props) {
  const { tokens } = useTheme();
  const mood = getMood(presence?.mood) ?? MOODS[0];
  const activity = getActivity(presence?.action);
  const wellBg = adjustColor(tokens.surface, -6);

  if (!open) {
    if (hideLauncher) return null;
    return (
      <Pressable
        onPress={() => onOpenChange(true)}
        accessibilityLabel="Set your mood and activity"
        style={[
          styles.launcher,
          {
            bottom: bottomOffset,
            backgroundColor: tokens.surface,
            borderColor: tokens.borderMuted,
          },
        ]}
      >
        <MoodBlobatar mood={mood} size={36} />
        {activity && activity.id !== 'home' && (
          <View
            style={[
              styles.launcherSubBadge,
              { backgroundColor: tokens.action, borderColor: tokens.surface },
            ]}
          >
            <PixelActivityIcon id={activity.id} size={12} color={tokens.textPrimary} />
          </View>
        )}
      </Pressable>
    );
  }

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
      <View style={styles.header}>
        <Text style={[styles.title, { color: tokens.textPrimary, fontFamily: fonts.bold }]}>
          How are you?
        </Text>
        <Pressable onPress={() => onOpenChange(false)} accessibilityLabel="Close" hitSlop={12} style={styles.close}>
          <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
        </Pressable>
      </View>

      <Text style={[styles.section, { color: tokens.highlight, fontFamily: fonts.bold }]}>MOOD</Text>
      <View style={styles.chips}>
        {MOODS.map((m) => {
          const selected = presence?.mood === m.id;
          return (
            <Pressable
              key={m.id}
              onPress={() => onSelectMood(m.id)}
              accessibilityLabel={`Mood: ${m.label}`}
              accessibilityState={{ selected }}
              style={[
                styles.chip,
                { borderColor: tokens.borderMuted, backgroundColor: wellBg },
                selected && {
                  backgroundColor: tokens.action,
                  borderColor: tokens.action,
                },
              ]}
            >
              <MoodBlobatar mood={m} size={22} />
              <Text style={[styles.chipLabel, { color: tokens.textPrimary, fontFamily: fonts.semibold }]}>
                {m.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, { color: tokens.highlight, fontFamily: fonts.bold }]}>ACTIVITY</Text>
      <View style={styles.chips}>
        {ACTIVITIES.map((a) => {
          const selected = (presence?.action ?? 'home') === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => onSelectAction(a.id)}
              accessibilityLabel={`Activity: ${a.label}`}
              accessibilityState={{ selected }}
              style={[
                styles.chip,
                { borderColor: tokens.borderMuted, backgroundColor: wellBg },
                selected && {
                  backgroundColor: tokens.action,
                  borderColor: tokens.action,
                },
              ]}
            >
              <PixelActivityIcon id={a.id} size={16} color={tokens.textPrimary} />
              <Text style={[styles.chipLabel, { color: tokens.textPrimary, fontFamily: fonts.semibold }]}>
                {a.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.shareRow, { borderTopColor: wellBg }]}>
        <View style={styles.shareText}>
          <Text style={[styles.shareTitle, { color: tokens.textPrimary, fontFamily: fonts.bold }]}>
            Share with friends
          </Text>
          <Text style={[styles.hint, { color: tokens.highlight, fontFamily: fonts.medium }]}>
            {sharing
              ? 'Friends see your mood and activity, end-to-end encrypted.'
              : 'Friends will not see your mood or activity.'}
          </Text>
        </View>

        {/* Theme-matched pill toggle (replaces default blue system Switch) */}
        <Pressable
          accessibilityRole="switch"
          accessibilityLabel="Share presence with friends"
          accessibilityState={{ checked: sharing }}
          onPress={() => onSharingChange(!sharing)}
          style={[
            styles.toggleTrack,
            {
              backgroundColor: sharing ? tokens.action : wellBg,
              borderColor: sharing ? tokens.action : tokens.borderMuted,
            },
          ]}
        >
          <View
            style={[
              styles.toggleThumb,
              {
                backgroundColor: tokens.textPrimary,
                alignSelf: sharing ? 'flex-end' : 'flex-start',
              },
            ]}
          />
        </Pressable>
      </View>

      <View style={styles.footer}>
        <Text style={[styles.hint, { color: tokens.highlight, fontFamily: fonts.medium }]}>
          Resets on its own after a few hours.
        </Text>
        <Pressable onPress={onReset} accessibilityLabel="Reset mood and activity" hitSlop={8}>
          <Text style={[styles.reset, { color: tokens.action, fontFamily: fonts.bold }]}>Reset</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  launcher: {
    position: 'absolute',
    left: 16,
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  launcherSubBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    gap: 8,
    elevation: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  section: { fontSize: 10.5, letterSpacing: 1.4, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  chipLabel: { fontSize: 13 },
  shareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  shareText: { flex: 1 },
  shareTitle: { fontSize: 14 },
  toggleTrack: {
    width: 50,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 3,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  hint: { fontSize: 11.5 },
  reset: { fontSize: 13 },
});
