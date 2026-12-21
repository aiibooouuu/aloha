import React, { memo, useEffect, useMemo } from 'react';
import { Group, Path } from '@shopify/react-native-skia';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import type { CitySeason, CityTimeOfDay } from '../CityTypes';
import { addOval, mkPath, rnd } from './skiaUtils';

type Props = {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
  width: number;
  height: number;
  reducedMotion?: boolean;
  animationIntensity?: number;
};

/**
 * Lightweight, Android-friendly seasonal weather layer.
 * Uses a single batched SkPath per effect and translates it smoothly on the UI thread,
 * respecting both reducedMotion and animationIntensity.
 */
function CityWeatherEffects({
  season,
  timeOfDay,
  width,
  height,
  reducedMotion = false,
  animationIntensity = 1,
}: Props) {
  const progress = useSharedValue(0);
  const clampedIntensity = Math.max(0, Math.min(1, animationIntensity));
  const shouldAnimate = !reducedMotion && clampedIntensity > 0.05 && season !== 'summer';

  useEffect(() => {
    if (!shouldAnimate) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }

    const duration =
      season === 'monsoon' ? 950 : season === 'autumn' ? 6800 : 8200;

    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration, easing: Easing.linear }),
      -1,
      false,
    );

    return () => {
      cancelAnimation(progress);
    };
  }, [shouldAnimate, season, progress]);

  const particles = useMemo(() => {
    const w = Math.max(width, 320);
    const h = Math.max(height, 480);

    // Monsoon rain streaks (tiled vertically for seamless wrap)
    const rain = mkPath();
    const rainCount = Math.round(38 * Math.max(0.4, clampedIntensity));
    for (let i = 0; i < rainCount; i++) {
      const rx = rnd(i * 3.7 + 1) * (w + 160) - 80;
      const ry = rnd(i * 7.3 + 5) * h;
      const len = 14 + rnd(i * 11.1) * 14;
      for (const offsetY of [0, -h]) {
        rain.moveTo(rx, ry + offsetY);
        rain.lineTo(rx - len * 0.28, ry + len + offsetY);
      }
    }

    // Autumn falling leaves (two warm hues)
    const leavesA = mkPath();
    const leavesB = mkPath();
    const leafCount = Math.round(22 * Math.max(0.4, clampedIntensity));
    for (let i = 0; i < leafCount; i++) {
      const lx = rnd(i * 5.9 + 2) * w;
      const ly = rnd(i * 9.7 + 3) * h;
      const target = i % 2 === 0 ? leavesA : leavesB;
      for (const offsetY of [0, -h]) {
        addOval(target, lx, ly + offsetY, 4.2, 2.2);
      }
    }

    // Winter snowflakes
    const snow = mkPath();
    const snowCount = Math.round(34 * Math.max(0.4, clampedIntensity));
    for (let i = 0; i < snowCount; i++) {
      const sx = rnd(i * 4.3 + 8) * w;
      const sy = rnd(i * 8.1 + 4) * h;
      const r = 1.6 + rnd(i * 13.3) * 2.0;
      for (const offsetY of [0, -h]) {
        snow.addCircle(sx, sy + offsetY, r);
      }
    }

    return {
      rain: rain.build(),
      leavesA: leavesA.build(),
      leavesB: leavesB.build(),
      snow: snow.build(),
    };
  }, [width, height, clampedIntensity]);

  const rainTransform = useDerivedValue(() => [
    { translateX: -progress.value * 48 },
    { translateY: progress.value * Math.max(height, 480) },
  ]);

  const driftTransform = useDerivedValue(() => [
    { translateX: Math.sin(progress.value * Math.PI * 2) * 22 },
    { translateY: progress.value * Math.max(height, 480) },
  ]);

  if (clampedIntensity <= 0 || season === 'summer') {
    return null;
  }

  if (season === 'monsoon') {
    return (
      <Group transform={rainTransform}>
        <Path
          path={particles.rain}
          color={timeOfDay === 'night' ? '#AFC8DC' : '#DDEBF2'}
          style="stroke"
          strokeWidth={1.3}
          strokeCap="round"
          opacity={0.42 * clampedIntensity}
        />
      </Group>
    );
  }

  if (season === 'autumn') {
    return (
      <Group transform={driftTransform}>
        <Path path={particles.leavesA} color="#D46F3E" opacity={0.62 * clampedIntensity} />
        <Path path={particles.leavesB} color="#E6A645" opacity={0.62 * clampedIntensity} />
      </Group>
    );
  }

  return (
    <Group transform={driftTransform}>
      <Path path={particles.snow} color="#FFFFFF" opacity={0.68 * clampedIntensity} />
    </Group>
  );
}

export default memo(CityWeatherEffects);
