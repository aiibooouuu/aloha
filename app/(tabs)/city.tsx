import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { useTheme } from '@/contexts/theme-context';
import CityScene from '@/components/city/CityScene';
import CityFriendCard from '@/components/city/controls/CityFriendCard';
import CityFriendModals from '@/components/city/controls/CityFriendModals';
import CityFriendsPanel from '@/components/city/controls/CityFriendsPanel';
import CityLandmarkPanel from '@/components/city/controls/CityLandmarkPanel';
import type { CityBuilding, CityTimeOfDay } from '@/components/city/CityTypes';
import { useCityResidents } from '@/components/city/hooks/useCityResidents';
import { useFriendsManagement } from '@/components/city/hooks/useFriendsManagement';
import { getUserProfile, type UserProfile } from '@/storage/profile';

// The profile has no id, so the current user uses a fixed local id.
const ME_ID = 'me';

// Space reserved for the floating tab bar. Adjust if the bar height changes.
const PANEL_BOTTOM_OFFSET = 104;

/** Follows device local time: day 07:00-17:00, sunset 17:00-20:00, otherwise night. */
function getTimeOfDay(date: Date): CityTimeOfDay {
  const hour = date.getHours();
  if (hour >= 7 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'sunset';
  return 'night';
}

export default function CityScreen() {
  const { tokens } = useTheme();
  const management = useFriendsManagement();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [selectedResidentId, setSelectedResidentId] = useState<string | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<CityBuilding | null>(null);
  const [focusRequest, setFocusRequest] = useState<{ id: string; nonce: number } | null>(null);
  const [timeOfDay, setTimeOfDay] = useState<CityTimeOfDay>(() => getTimeOfDay(new Date()));

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getUserProfile()
        .then((p) => alive && setProfile(p))
        .catch(() => undefined);
      return () => {
        alive = false;
      };
    }, []),
  );

  useEffect(() => {
    const timer = setInterval(() => setTimeOfDay(getTimeOfDay(new Date())), 60_000);
    return () => clearInterval(timer);
  }, []);

  const me = useMemo(
    () => (profile ? { id: ME_ID, name: profile.name, avatarSeed: profile.avatarSeed } : null),
    [profile],
  );

  const { residents } = useCityResidents(me, management.friends);

  // Look the resident up each render so the card never shows stale presence.
  const selectedResident = useMemo(
    () => residents.find((r) => r.id === selectedResidentId) ?? null,
    [residents, selectedResidentId],
  );
  const friendCount = useMemo(() => residents.filter((r) => !r.isCurrentUser).length, [residents]);

  const dismiss = useCallback(() => {
    setSelectedResidentId(null);
    setSelectedBuilding(null);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: tokens.bg }]}>
      <CityScene
        timeOfDay={timeOfDay}
        residents={residents}
        selectedResidentId={selectedResidentId}
        focusRequest={focusRequest}
        onResidentPress={(resident) => {
          setSelectedBuilding(null);
          setSelectedResidentId(resident.id);
        }}
        onBuildingPress={(building) => {
          setSelectedResidentId(null);
          setSelectedBuilding(building);
        }}
        onMapPress={dismiss}
      />

      {selectedResident && (
        <CityFriendCard
          resident={selectedResident}
          bottomOffset={PANEL_BOTTOM_OFFSET}
          onClose={dismiss}
          // onGesture intentionally omitted: wired only when the transport exists.
        />
      )}

      {selectedBuilding && !selectedResident && (
        <CityLandmarkPanel
          building={selectedBuilding}
          bottomOffset={PANEL_BOTTOM_OFFSET}
          residentCount={friendCount}
          onClose={dismiss}
        />
      )}

      <CityFriendsPanel
        friends={management.friends}
        requests={management.requests}
        bottomOffset={PANEL_BOTTOM_OFFSET}
        hideLauncher={!!selectedResident || !!selectedBuilding}
        onSelectFriend={(friend) => {
          setSelectedBuilding(null);
          setSelectedResidentId(friend.id);
          setFocusRequest((prev) => ({ id: friend.id, nonce: (prev?.nonce ?? 0) + 1 }));
        }}
        onAddFriend={management.openAddFriend}
        onAcceptRequest={(request) => void management.handleAcceptRequest(request)}
        onDeclineRequest={(id) => void management.handleDeclineRequest(id)}
        onCancelRequest={(id) => void management.handleCancelRequest(id)}
        onRemoveFriend={management.handleRemoveFriend}
      />

      <CityFriendModals m={management} profile={profile} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
});