import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { X } from 'lucide-react-native';

import { useTheme } from '@/contexts/theme-context';
import { fonts } from '@/constants/theme';
import type { LocalPresence } from '@/storage/cityPresence';

import { ACTIVITIES, MOODS, getActivity, getMood } from '../data/cityActivities';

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
  const mood = getMood(presence?.mood);
  const activity = getActivity(presence?.action);

  if (!open) {
    if (hideLauncher) return null;
    return (
      <Pressable
        onPress={() => onOpenChange(true)}
        accessibilityLabel="Set your mood and activity"
        style={[styles.launcher, { bottom: bottomOffset, backgroundColor: tokens.surface, borderColor: tokens.borderMuted }]}
      >
        <Text style={styles.launcherEmoji}>{mood?.emoji ?? '🙂'}</Text>
        {activity && activity.id !== 'home' && <Text style={styles.launcherSub}>{activity.emoji}</Text>}
      </Pressable>
    );
  }

  return (
    <Animated.View
      entering={FadeInDown.duration(180)}
      exiting={FadeOutDown.duration(140)}
      style={[styles.panel, { bottom: bottomOffset, backgroundColor: tokens.surface, borderColor: tokens.borderMuted }]}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: tokens.textPrimary, fontFamily: fonts.bold }]}>How are you?</Text>
        <Pressable onPress={() => onOpenChange(false)} accessibilityLabel="Close" hitSlop={12} style={styles.close}>
          <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
        </Pressable>
      </View>

      <Text style={[styles.section, { color: tokens.highlight }]}>MOOD</Text>
      <View style={styles.chips}>
        {MOODS.map((m) => {
          const selected = presence?.mood === m.id;
          return (
            <Pressable
              key={m.id}
              onPress={() => onSelectMood(m.id)}
              accessibilityLabel={`Mood: ${m.label}`}
              accessibilityState={{ selected }}
              style={[styles.chip, { borderColor: tokens.borderMuted }, selected && { backgroundColor: tokens.action }]}
            >
              <Text style={styles.chipEmoji}>{m.emoji}</Text>
              <Text style={[styles.chipLabel, { color: tokens.textPrimary }]}>{m.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={[styles.section, { color: tokens.highlight }]}>ACTIVITY</Text>
      <View style={styles.chips}>
        {ACTIVITIES.map((a) => {
          const selected = (presence?.action ?? 'home') === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => onSelectAction(a.id)}
              accessibilityLabel={`Activity: ${a.label}`}
              accessibilityState={{ selected }}
              style={[styles.chip, { borderColor: tokens.borderMuted }, selected && { backgroundColor: tokens.action }]}
            >
              <Text style={styles.chipEmoji}>{a.emoji}</Text>
              <Text style={[styles.chipLabel, { color: tokens.textPrimary }]}>{a.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.shareRow}>
        <View style={styles.shareText}>
          <Text style={[styles.shareTitle, { color: tokens.textPrimary }]}>Share with friends</Text>
          <Text style={[styles.hint, { color: tokens.highlight }]}>
            {sharing ? 'Friends see your mood and activity, end-to-end encrypted.' : 'Friends will not see your mood or activity.'}
          </Text>
        </View>
        <Switch value={sharing} onValueChange={onSharingChange} accessibilityLabel="Share presence with friends" />
      </View>

      <View style={styles.footer}>
        <Text style={[styles.hint, { color: tokens.highlight }]}>
          Resets on its own after a few hours.
        </Text>
        <Pressable onPress={onReset} accessibilityLabel="Reset mood and activity" hitSlop={8}>
          <Text style={[styles.reset, { color: tokens.action }]}>Reset</Text>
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
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  launcherEmoji: { fontSize: 26 },
  launcherSub: { position: 'absolute', right: -2, bottom: -2, fontSize: 16 },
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
  section: { fontSize: 10.5, letterSpacing: 1.4, fontWeight: '700', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  chipEmoji: { fontSize: 16 },
  chipLabel: { fontSize: 13, fontWeight: '600' },
  shareRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  shareText: { flex: 1 },
  shareTitle: { fontSize: 14, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  hint: { fontSize: 11.5 },
  reset: { fontSize: 13, fontWeight: '700' },
});