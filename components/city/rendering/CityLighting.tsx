import React, { memo, useEffect } from 'react';
import {
  Circle,
  Fill,
  Group,
  LinearGradient,
  RadialGradient,
  vec,
} from '@shopify/react-native-skia';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { CITY_LIGHTING_CONFIG } from '../CityConfig';
import type { CitySeason, CityTimeOfDay } from '../CityTypes';
import { CITY_STREET_LAMPS } from '../renderers/CityLandmarkDecorations';
import { g } from './skiaUtils';

/**
 * Dynamic world-space lighting rendered inside the camera-transformed Group.
 * Uses a single lightweight UI-thread Reanimated oscillation so street lamps
 * and the fountain breathe gently at dusk/night with zero React re-renders.
 */
export const CityWorldLighting = memo(function CityWorldLighting({
  timeOfDay,
  reducedMotion = false,
  animationIntensity = 1,
}: {
  timeOfDay: CityTimeOfDay;
  reducedMotion?: boolean;
  animationIntensity?: number;
}) {
  const pulse = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, animationIntensity));
  const shouldPulse = timeOfDay !== 'day' && !reducedMotion && clamped > 0.05;

  useEffect(() => {
    if (!shouldPulse) {
      cancelAnimation(pulse);
      pulse.value = 0;
      return;
    }
    pulse.value = 0;
    pulse.value = withRepeat(
      withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => cancelAnimation(pulse);
  }, [shouldPulse, pulse]);

  const dynamicOpacity = useDerivedValue(() => {
    const base = timeOfDay === 'night' ? 0.94 : 0.65;
    return base + pulse.value * 0.12 * clamped;
  }, [timeOfDay, clamped]);

  if (timeOfDay === 'day') return null;

  const cfg = CITY_LIGHTING_CONFIG[timeOfDay];
  const isNight = timeOfDay === 'night';
  const sqCenter = g(15.5, 12.0);
  const homeCenter = g(6.5, 6.9);
  const gardenCenter = g(5.5, 17.8);
  const marketCenter = g(20.4, 13.8);
  const dockCenter = g(32.0, 4.7);
  const uniCenter = g(27.4, 21.8);

  return (
    <Group opacity={dynamicOpacity}>
      {/* Warm golden pools under every street lamp */}
      {CITY_STREET_LAMPS.map((lamp) => {
        const p = g(lamp.col, lamp.row);
        const r = (lamp.radius ?? 56) * (isNight ? 1.28 : 1.0);
        return (
          <Circle key={`glow-${lamp.id}`} cx={p.x} cy={p.y} r={r}>
            <RadialGradient
              c={vec(p.x, p.y)}
              r={r}
              colors={[
                `rgba(255,216,118,${cfg.lampOpacity * 0.64})`,
                `rgba(255,178,76,${cfg.lampOpacity * 0.24})`,
                'rgba(255,178,76,0)',
              ]}
            />
          </Circle>
        );
      })}

      {/* Aloha Square Fountain glowing cyan-gold underwater illumination */}
      <Circle cx={sqCenter.x} cy={sqCenter.y} r={126}>
        <RadialGradient
          c={vec(sqCenter.x, sqCenter.y)}
          r={126}
          colors={[
            isNight ? 'rgba(110,238,255,0.46)' : 'rgba(255,205,120,0.36)',
            isNight ? 'rgba(255,215,130,0.20)' : 'rgba(255,160,90,0.14)',
            'rgba(255,215,130,0)',
          ]}
        />
      </Circle>

      {/* Community Garden warm lantern & firefly ambience */}
      <Circle cx={gardenCenter.x} cy={gardenCenter.y} r={112}>
        <RadialGradient
          c={vec(gardenCenter.x, gardenCenter.y)}
          r={112}
          colors={[`rgba(255,224,130,${cfg.lampOpacity * 0.38})`, 'rgba(255,224,130,0)']}
        />
      </Circle>

      {/* Big Market warm night bazaar glow */}
      <Circle cx={marketCenter.x} cy={marketCenter.y} r={108}>
        <RadialGradient
          c={vec(marketCenter.x, marketCenter.y)}
          r={108}
          colors={[`rgba(255,196,105,${cfg.lampOpacity * 0.44})`, 'rgba(255,196,105,0)']}
        />
      </Circle>

      {/* Cozy porch glow at Your Home */}
      <Circle cx={homeCenter.x} cy={homeCenter.y} r={76}>
        <RadialGradient
          c={vec(homeCenter.x, homeCenter.y)}
          r={76}
          colors={[`rgba(255,208,120,${cfg.lampOpacity * 0.52})`, 'rgba(255,208,120,0)']}
        />
      </Circle>

      {/* Warm lantern reflection shimmering across the Splash Lake Dock */}
      <Circle cx={dockCenter.x} cy={dockCenter.y} r={96}>
        <RadialGradient
          c={vec(dockCenter.x, dockCenter.y)}
          r={96}
          colors={[
            `rgba(255,222,128,${cfg.lampOpacity * 0.45})`,
            `rgba(90,220,245,${cfg.lampOpacity * 0.2})`,
            'rgba(90,220,245,0)',
          ]}
        />
      </Circle>

      {/* Aloha University campus courtyard night glow */}
      <Circle cx={uniCenter.x} cy={uniCenter.y} r={118}>
        <RadialGradient
          c={vec(uniCenter.x, uniCenter.y)}
          r={118}
          colors={[`rgba(255,212,126,${cfg.lampOpacity * 0.42})`, 'rgba(255,212,126,0)']}
        />
      </Circle>
    </Group>
  );
});

/**
 * Screen-space dynamic atmospheric lighting:
 * - Day: subtle warm top-left sunlight wash (monsoon gets cool overcast tone)
 * - Sunset: directional diagonal golden-hour sun-beam gradient from amber -> coral -> twilight violet
 * - Night: deep midnight navy atmosphere with soft vignette depth
 */
export const CityAtmosphereOverlay = memo(function CityAtmosphereOverlay({
  season,
  timeOfDay,
  width = 400,
  height = 800,
}: {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
  width?: number;
  height?: number;
}) {
  const w = Math.max(width, 320);
  const h = Math.max(height, 480);

  if (timeOfDay === 'sunset') {
    return (
      <Group>
        <Fill>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(w, h)}
            colors={[
              'rgba(255, 190, 92, 0.24)',
              'rgba(255, 118, 66, 0.22)',
              'rgba(88, 48, 120, 0.28)',
            ]}
          />
        </Fill>
      </Group>
    );
  }

  if (timeOfDay === 'night') {
    return (
      <Group>
        <Fill>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(0, h)}
            colors={[
              'rgba(6, 12, 34, 0.62)',
              'rgba(10, 18, 46, 0.50)',
              'rgba(7, 13, 36, 0.60)',
            ]}
          />
        </Fill>
      </Group>
    );
  }

  return (
    <Group>
      {season === 'monsoon' ? (
        <Fill color="#425C68" opacity={0.13} />
      ) : (
        <Fill>
          <LinearGradient
            start={vec(0, 0)}
            end={vec(w, h)}
            colors={['rgba(255, 250, 224, 0.08)', 'rgba(255, 250, 224, 0)']}
          />
        </Fill>
      )}
    </Group>
  );
});

export default CityAtmosphereOverlay;
