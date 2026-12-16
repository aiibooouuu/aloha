
import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';

import BlobatarAvatar from '@/components/BlobatarAvatar';

import { gridToWorld } from '../CityCoordinates';
import type { CityResident } from '../CityTypes';
import { useCityCameraContext } from '../hooks/useCityCamera';
import { getBaseView } from '../CityViewport';

const AVATAR = 26;
const RING = 3;
const MARKER = AVATAR + RING * 2;

const MOOD_EMOJI: Record<string, string> = {
  happy: '😊',
  calm: '😌',
  focused: '🎯',
  excited: '🤩',
  tired: '😴',
  sad: '😔',
  away: '🌙',
};

type MarkerProps = {
  resident: CityResident;
  selected: boolean;
  onPress?: (resident: CityResident) => void;
};

const Marker = memo(function Marker({
  resident,
  selected,
  onPress,
}: MarkerProps) {
  const cam = useCityCameraContext();

  const view = useMemo(
    () => getBaseView(cam.size.width, cam.size.height),
    [cam.size.width, cam.size.height],
  );

  const world = useMemo(
    () => gridToWorld(resident.position),
    [resident.position],
  );

  const baseX = world.x * view.scale + view.tx;
  const baseY = world.y * view.scale + view.ty;

  const style = useAnimatedStyle(() => {
    const s = cam.scale.value;
    const k = Math.pow(s, 0.6);
    const sx = cam.tx.value + s * baseX;
    const sy = cam.ty.value + s * baseY;

    return {
      transform: [
        { translateX: sx - MARKER / 2 },
        { translateY: sy - (MARKER * k) / 2 - MARKER / 2 },
        { scale: k },
      ],
    };
  });

  const labelStyle = useAnimatedStyle(() => ({
    opacity: resident.isCurrentUser
      ? 1
      : interpolate(
          cam.scale.value,
          [1.3, 1.8],
          [0, 1],
          Extrapolation.CLAMP,
        ),
  }));

  const handlePress = () => {
    cam.centerOn(world, Math.max(cam.scale.value, 1.8));
    onPress?.(resident);
  };

  const ringColor = selected
    ? '#F2A65A'
    : resident.isCurrentUser
      ? '#7BC17E'
      : '#FFFFFF';

  const emoji = resident.mood
    ? MOOD_EMOJI[resident.mood]
    : undefined;

  return (
    <Animated.View style={[styles.marker, style]}>
      <Pressable
        onPress={handlePress}
        hitSlop={10}
        accessibilityLabel={`${resident.name}${resident.isCurrentUser ? ' (you)' : ''}`}
        style={[styles.ring, { borderColor: ringColor }]}
      >
        <BlobatarAvatar
          name={resident.avatarSeed}
          size={AVATAR}
          background
        />
      </Pressable>

      {!resident.isCurrentUser && (
        <View
          style={[
            styles.dot,
            {
              backgroundColor: resident.online
                ? '#4CAF50'
                : '#9AA0A6',
            },
          ]}
        />
      )}

      {emoji && (
        <View style={styles.mood}>
          <Text style={styles.moodText}>{emoji}</Text>
        </View>
      )}

      <Animated.View
        style={[styles.label, labelStyle]}
        pointerEvents="none"
      >
        <Text style={styles.labelText} numberOfLines={1}>
          {resident.isCurrentUser ? 'You' : resident.name}
        </Text>
      </Animated.View>
    </Animated.View>
  );
});

type Props = {
  residents: CityResident[];
  selectedId?: string | null;
  onResidentPress?: (resident: CityResident) => void;
  focusRequest?: {
    id: string;
    nonce: number;
  } | null;
};

export default function CityBlobtarLayer({
  residents,
  selectedId,
  onResidentPress,
  focusRequest,
}: Props) {
  const cam = useCityCameraContext();
  const lastNonce = useRef<number | null>(null);

  useEffect(() => {
    if (!focusRequest) return;

    if (focusRequest.nonce === lastNonce.current) {
      return;
    }

    const target = residents.find(
      (resident) => resident.id === focusRequest.id,
    );

    if (!target || cam.size.width === 0) return;

    lastNonce.current = focusRequest.nonce;

    cam.centerOn(
      gridToWorld(target.position),
      Math.max(cam.scale.value, 1.8),
    );
  }, [focusRequest, residents, cam]);

  const ordered = useMemo(
    () =>
      [...residents].sort(
        (a, b) =>
          a.position.col +
          a.position.row -
          (b.position.col + b.position.row),
      ),
    [residents],
  );

  if (cam.size.width === 0) return null;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="box-none"
    >
      {ordered.map((resident) => (
        <Marker
          key={resident.id}
          resident={resident}
          selected={resident.id === selectedId}
          onPress={onResidentPress}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  marker: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: MARKER,
    height: MARKER,
  },
  ring: {
    width: MARKER,
    height: MARKER,
    borderRadius: MARKER / 2,
    borderWidth: RING / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    elevation: 4,
  },
  dot: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  mood: {
    position: 'absolute',
    right: -6,
    top: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
  },
  moodText: {
    fontSize: 11,
  },
  label: {
    position: 'absolute',
    top: MARKER + 2,
    left: -20,
    right: -20,
    alignItems: 'center',
  },
  labelText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#2E2A26',
    backgroundColor: 'rgba(255,255,255,0.85)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
