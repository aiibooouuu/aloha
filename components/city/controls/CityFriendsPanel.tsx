import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { Check, MapPin, Plus, Search, UserRoundX, Users, X } from 'lucide-react-native';

import BlobatarAvatar from '@/components/BlobatarAvatar';
import { useTheme } from '@/contexts/theme-context';
import { fonts } from '@/constants/theme';
import type { Friend, FriendRequest, PresenceStatus } from '@/types/friends';

import { formatFriendDisplayName } from '../hooks/useFriendsManagement';

const STATUS_LABEL: Record<PresenceStatus, string> = { online: 'Online', away: 'Away', offline: 'Offline' };
const STATUS_COLOR: Record<PresenceStatus, string> = { online: '#38C976', away: '#D69A3A', offline: '#77727A' };

type Props = {
  friends: Friend[];
  requests: FriendRequest[];
  /** Distance from the bottom of the screen, to sit above the tab bar. */
  bottomOffset: number;
  /** Hide the launcher button while another card is open. */
  hideLauncher?: boolean;
  onSelectFriend: (friend: Friend) => void;
  onAddFriend: () => void;
  onAcceptRequest: (request: FriendRequest) => void;
  onDeclineRequest: (requestId: string) => void;
  onCancelRequest: (requestId: string) => void;
  onRemoveFriend: (friend: Friend) => void;
};

export default function CityFriendsPanel({
  friends,
  requests,
  bottomOffset,
  hideLauncher,
  onSelectFriend,
  onAddFriend,
  onAcceptRequest,
  onDeclineRequest,
  onCancelRequest,
  onRemoveFriend,
}: Props) {
  const { tokens } = useTheme();
  const { height } = useWindowDimensions();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => formatFriendDisplayName(f.name).toLowerCase().includes(q));
  }, [friends, query]);

  const incomingCount = requests.filter((r) => r.direction === 'incoming').length;
  const onlineCount = friends.filter((f) => f.status === 'online').length;

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  if (!open) {
    if (hideLauncher) return null;
    return (
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityLabel="Open friends"
        style={[styles.launcher, { bottom: bottomOffset, backgroundColor: tokens.action }]}
      >
        <Users size={24} strokeWidth={2.3} color={tokens.textPrimary} />
        {incomingCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{incomingCount}</Text>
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
        { bottom: bottomOffset, maxHeight: height * 0.55, backgroundColor: tokens.surface, borderColor: tokens.borderMuted },
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: tokens.textPrimary, fontFamily: fonts.bold }]}>Friends</Text>
          <Text style={[styles.sub, { color: tokens.highlight, fontFamily: fonts.medium }]}>
            {friends.length} in your circle · {onlineCount} online
          </Text>
        </View>
        <Pressable onPress={onAddFriend} accessibilityLabel="Add friend" style={[styles.roundBtn, { backgroundColor: tokens.action }]}>
          <Plus size={20} strokeWidth={2.5} color={tokens.textPrimary} />
        </Pressable>
        <Pressable onPress={close} accessibilityLabel="Close friends" style={styles.roundBtn}>
          <X size={20} strokeWidth={2.4} color={tokens.textPrimary} />
        </Pressable>
      </View>

      <View style={[styles.search, { borderColor: tokens.borderMuted }]}>
        <Search size={16} strokeWidth={2.2} color={tokens.borderMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search friends"
          placeholderTextColor={tokens.borderMuted}
          style={[styles.searchInput, { color: tokens.textPrimary }]}
          autoCorrect={false}
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {requests.length > 0 && (
          <>
            <Text style={[styles.section, { color: tokens.highlight }]}>FRIEND REQUESTS</Text>
            {requests.map((request) => {
              const incoming = request.direction === 'incoming';
              const name = formatFriendDisplayName(request.name);
              return (
                <View key={request.id} style={[styles.row, { borderColor: tokens.borderMuted }]}>
                  <BlobatarAvatar name={request.avatarSeed ?? request.name} size={38} />
                  <View style={styles.rowText}>
                    <Text numberOfLines={1} style={[styles.name, { color: tokens.textPrimary }]}>{name}</Text>
                    <Text numberOfLines={1} style={[styles.meta, { color: tokens.highlight }]}>
                      {incoming ? 'Wants to connect with you' : 'Friend request sent'}
                    </Text>
                  </View>
                  {incoming ? (
                    <>
                      <Pressable onPress={() => onAcceptRequest(request)} accessibilityLabel={`Accept ${name}`} style={[styles.iconBtn, { backgroundColor: tokens.action }]}>
                        <Check size={16} strokeWidth={2.6} color={tokens.textPrimary} />
                      </Pressable>
                      <Pressable onPress={() => onDeclineRequest(request.id)} accessibilityLabel={`Decline ${name}`} style={styles.iconBtn}>
                        <UserRoundX size={16} strokeWidth={2.2} color={tokens.highlight} />
                      </Pressable>
                    </>
                  ) : (
                    <Pressable onPress={() => onCancelRequest(request.id)} accessibilityLabel={`Cancel request to ${name}`} style={styles.cancel}>
                      <Text style={[styles.cancelText, { color: tokens.highlight }]}>Cancel</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </>
        )}

        <Text style={[styles.section, { color: tokens.highlight }]}>YOUR CIRCLE</Text>
        {filtered.length === 0 ? (
          <Text style={[styles.empty, { color: tokens.highlight }]}>
            {friends.length === 0 ? 'Your circle is empty. Tap + to invite a friend.' : 'No friends match your search.'}
          </Text>
        ) : (
          filtered.map((friend) => {
            const name = formatFriendDisplayName(friend.name);
            const onMap = !friend.hidden && friend.connectionState !== 'blocked';
            return (
              <View key={friend.id} style={[styles.row, { borderColor: tokens.borderMuted }]}>
                <View>
                  <BlobatarAvatar name={friend.avatarSeed ?? friend.name} size={38} />
                  <View style={[styles.dot, { backgroundColor: STATUS_COLOR[friend.status], borderColor: tokens.surface }]} />
                </View>
                <View style={styles.rowText}>
                  <Text numberOfLines={1} style={[styles.name, { color: tokens.textPrimary }]}>{name}</Text>
                  <Text numberOfLines={1} style={[styles.meta, { color: tokens.highlight }]}>
                    {STATUS_LABEL[friend.status]}
                    {!onMap ? ' · Hidden on map' : friend.activity ? ` · ${friend.activity}` : ''}
                  </Text>
                </View>
                <Pressable
                  disabled={!onMap}
                  onPress={() => {
                    onSelectFriend(friend);
                    close();
                  }}
                  accessibilityLabel={`Find ${name} on the map`}
                  style={[styles.iconBtn, !onMap && styles.disabled]}
                >
                  <MapPin size={16} strokeWidth={2.2} color={tokens.action} />
                </Pressable>
                <Pressable onPress={() => onRemoveFriend(friend)} accessibilityLabel={`Remove ${name}`} style={styles.iconBtn}>
                  <UserRoundX size={16} strokeWidth={2.2} color={tokens.highlight} />
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  launcher: {
    position: 'absolute',
    right: 16,
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: '#E4572E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  panel: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 24,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    elevation: 10,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerText: { flex: 1 },
  title: { fontSize: 20 },
  sub: { fontSize: 12, marginTop: 1 },
  roundBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 14,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 0 },
  list: { gap: 8, paddingBottom: 4 },
  section: { fontSize: 10.5, letterSpacing: 1.4, fontWeight: '700', marginTop: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  rowText: { flex: 1 },
  name: { fontSize: 14.5, fontWeight: '700' },
  meta: { fontSize: 11.5, marginTop: 1 },
  dot: { position: 'absolute', right: -2, bottom: -2, width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  disabled: { opacity: 0.35 },
  cancel: { paddingHorizontal: 12, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 11.5, fontWeight: '700' },
  empty: { fontSize: 12.5, textAlign: 'center', paddingVertical: 14 },
});