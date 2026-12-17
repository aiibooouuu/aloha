import React, { memo, useMemo } from 'react';
import {
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import { CITY_PALETTES } from '../CityConfig';
import type { CitySeason, CityTimeOfDay } from '../CityTypes';
import { addOval, addPoly, mkPath, rnd, shade } from './skiaUtils';

/** Screen-space sky gradient [top, bottom] for night and sunset (day uses the season palette). */
export const SKY: Record<'sunset' | 'night', [string, string]> = {
  sunset: ['#6A7CB5', '#FFC285'],
  night: ['#0B1531', '#2B3A6D'],
};

const MTN: Record<
  CitySeason,
  { far: [string, string]; mid: [string, string]; snow: string; snowOpacity: number }
> = {
  summer: { far: ['#AFC3D6', '#93AAC0'], mid: ['#86A89F', '#6F918A'], snow: '#FFFFFF', snowOpacity: 0.88 },
  autumn: { far: ['#CDB9A6', '#B39D8E'], mid: ['#A89268', '#8F7A5A'], snow: '#F4EDE4', snowOpacity: 0.55 },
  winter: { far: ['#C5D3E0', '#A9BCCF'], mid: ['#9FB5BF', '#87A0AC'], snow: '#FFFFFF', snowOpacity: 1.0 },
  monsoon: { far: ['#869BAD', '#6F8599'], mid: ['#648583', '#527372'], snow: '#DFE8EE', snowOpacity: 0.65 },
};

type Range = { left: SkPath; right: SkPath; snow: SkPath; body: SkPath };

function buildStaticRange(
  width: number,
  baseY: number,
  seed: number,
  minH: number,
  maxH: number,
  step: number,
): Range {
  const left = mkPath();
  const right = mkPath();
  const snow = mkPath();
  const body = mkPath();
  addPoly(body, [
    { x: -40, y: baseY },
    { x: width + 40, y: baseY },
    { x: width + 40, y: baseY + 260 },
    { x: -40, y: baseY + 260 },
  ]);

  let x = -step * 0.4;
  let i = 0;
  while (x < width + step) {
    const h = minH + rnd(seed + i * 3.1) * (maxH - minH);
    const w = step * (0.72 + rnd(seed + i * 5.3) * 0.48);
    const py = baseY - h;
    addPoly(left, [{ x: x - w, y: baseY }, { x, y: py }, { x, y: baseY }]);
    addPoly(right, [{ x, y: py }, { x: x + w, y: baseY }, { x, y: baseY }]);
    const f = 0.3;
    addPoly(snow, [
      { x, y: py },
      { x: x + w * f, y: py + h * f },
      { x: x + w * f * 0.45, y: py + h * f * 0.7 },
      { x, y: py + h * f * 1.15 },
      { x: x - w * f * 0.5, y: py + h * f * 0.72 },
      { x: x - w * f, y: py + h * f },
    ]);
    x += step * (0.72 + rnd(seed + i * 7.7) * 0.45);
    i++;
  }
  return { left, right, snow, body };
}

type Props = {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
  width: number;
  height: number;
};

/**
 * Static screen-space sky, sun/moon, clouds, and layered mountain horizon.
 * Stays anchored at the top of the viewport while the Township-style city world pans/zooms below.
 */
function CityBackdrop({ season, timeOfDay, width, height }: Props) {
  const horizonY = Math.round(height * 0.34);

  const geo = useMemo(() => {
    const w = Math.max(width, 320);
    const far = buildStaticRange(w, horizonY - 6, 11, 58, 118, 92);
    const mid = buildStaticRange(w, horizonY + 14, 47, 32, 68, 76);

    const treeline = mkPath();
    for (let x = -12, i = 0; x < w + 16; x += 11, i++) {
      const h = 11 + rnd(i * 2.3) * 14;
      const y = horizonY + 18 + rnd(i * 9.1) * 5;
      addPoly(treeline, [{ x: x - 6, y }, { x, y: y - h }, { x: x + 6, y }]);
    }

    const cloudBody = mkPath();
    const cloudShadow = mkPath();
    const clouds: [number, number, number][] = [
      [w * 0.14, horizonY * 0.48, 0.72],
      [w * 0.46, horizonY * 0.3, 0.65],
      [w * 0.76, horizonY * 0.44, 0.82],
      [w * 0.92, horizonY * 0.62, 0.55],
    ];
    clouds.forEach(([cx, cy, s]) => {
      const parts: [number, number, number][] = [
        [-0.55, 0, 0.48],
        [-0.08, -0.32, 0.62],
        [0.45, -0.08, 0.52],
        [0.88, 0.08, 0.38],
      ];
      parts.forEach(([dx, dy, r]) => {
        cloudBody.addCircle(cx + dx * 28 * s, cy + dy * 28 * s, r * 28 * s);
        cloudShadow.addCircle(cx + dx * 28 * s, cy + dy * 28 * s + 4, r * 28 * s);
      });
      addOval(cloudBody, cx + 10 * s, cy + 10 * s, 36 * s, 9 * s);
      addOval(cloudShadow, cx + 10 * s, cy + 14 * s, 36 * s, 9 * s);
    });

    const stars = mkPath();
    const starsBright = mkPath();
    for (let i = 0; i < 60; i++) {
      const sx = rnd(i * 1.7) * w;
      const sy = rnd(i * 4.9) * (horizonY - 24);
      const sr = 0.8 + rnd(i * 8.8) * 1.3;
      (i % 5 === 0 ? starsBright : stars).addCircle(sx, sy, sr);
    }

    const birds = mkPath();
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.2 + rnd(i * 3.3) * 0.6);
      const by = horizonY * (0.35 + rnd(i * 6.1) * 0.3);
      birds.moveTo(bx - 6, by);
      birds.quadTo(bx - 3, by - 4.5, bx, by);
      birds.quadTo(bx + 3, by - 4.5, bx + 6, by);
    }

    return { far, mid, treeline, cloudBody, cloudShadow, stars, starsBright, birds };
  }, [width, horizonY]);

  const m = MTN[season];
  const palette = CITY_PALETTES[season];
  const night = timeOfDay === 'night';
  const sunset = timeOfDay === 'sunset';
  const monsoon = season === 'monsoon';

  const cloudColor = night
    ? '#46537F'
    : sunset
      ? '#FFD4B5'
      : monsoon
        ? '#CBD5DC'
        : '#FFFFFF';
  const cloudShadow = night
    ? '#2E3A63'
    : sunset
      ? '#E9A98F'
      : monsoon
        ? '#9AAAB6'
        : '#D6E0EC';

  const treelineTop =
    season === 'autumn'
      ? 'rgba(136,78,44,0.52)'
      : season === 'winter'
        ? 'rgba(128,150,152,0.52)'
        : 'rgba(46,86,58,0.52)';

  return (
    <Group>
      {/* Celestial body */}
      {night ? (
        <>
          <Path path={geo.stars} color="#FFFFFF" opacity={0.72} />
          <Path path={geo.starsBright} color="#FFF4D1" opacity={0.95} />
          <Circle cx={width * 0.78} cy={horizonY * 0.38} r={74}>
            <RadialGradient
              c={vec(width * 0.78, horizonY * 0.38)}
              r={74}
              colors={['rgba(190,205,255,0.34)', 'rgba(190,205,255,0)']}
            />
          </Circle>
          <Circle cx={width * 0.78} cy={horizonY * 0.38} r={18} color="#F4F1E1" />
          <Circle cx={width * 0.78 - 5} cy={horizonY * 0.38 - 4} r={3.5} color="#DCD8C6" opacity={0.7} />
        </>
      ) : sunset ? (
        <>
          <Circle cx={width * 0.24} cy={horizonY * 0.76} r={115}>
            <RadialGradient
              c={vec(width * 0.24, horizonY * 0.76)}
              r={115}
              colors={['rgba(255,170,90,0.72)', 'rgba(255,170,90,0)']}
            />
          </Circle>
          <Circle cx={width * 0.24} cy={horizonY * 0.76} r={28} color="#FFB26B" />
        </>
      ) : (
        <>
          <Circle cx={width * 0.62} cy={horizonY * 0.38} r={96}>
            <RadialGradient
              c={vec(width * 0.62, horizonY * 0.38)}
              r={96}
              colors={[
                monsoon ? 'rgba(235,242,245,0.45)' : 'rgba(255,244,200,0.72)',
                'rgba(255,244,200,0)',
              ]}
            />
          </Circle>
          <Circle cx={width * 0.62} cy={horizonY * 0.38} r={23} color={monsoon ? '#ECF1F3' : '#FFF4C8'} />
        </>
      )}

      {/* Static clouds */}
      <Path path={geo.cloudShadow} color={cloudShadow} opacity={night ? 0.5 : monsoon ? 0.85 : 0.7} />
      <Path path={geo.cloudBody} color={cloudColor} opacity={night ? 0.6 : monsoon ? 0.94 : 0.92} />

      {/* Distant mountain range */}
      <Path path={geo.far.body} color={m.far[1]} />
      <Path path={geo.far.left} color={m.far[0]} />
      <Path path={geo.far.right} color={m.far[1]} />
      <Path path={geo.far.snow} color={m.snow} opacity={m.snowOpacity} />
      <Path path={geo.far.body} opacity={monsoon ? 0.45 : 0.35}>
        <LinearGradient
          start={vec(0, horizonY - 80)}
          end={vec(0, horizonY + 10)}
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.52)']}
        />
      </Path>

      {/* Nearer mountain range */}
      <Path path={geo.mid.body} color={m.mid[1]} />
      <Path path={geo.mid.left} color={m.mid[0]} />
      <Path path={geo.mid.right} color={m.mid[1]} />
      <Path path={geo.mid.snow} color={m.snow} opacity={m.snowOpacity * 0.55} />

      {/* Daytime birds */}
      {timeOfDay === 'day' && !monsoon && (
        <Path
          path={geo.birds}
          color="#3D4A56"
          style="stroke"
          strokeWidth={1.5}
          strokeCap="round"
          opacity={0.65}
        />
      )}

      {/* Horizon meadow ground base below the static mountains */}
      <Rect x={0} y={horizonY + 14} width={width} height={height - horizonY} color={palette.grassDark} />
      <Rect x={0} y={horizonY + 14} width={width} height={56}>
        <LinearGradient
          start={vec(0, horizonY + 14)}
          end={vec(0, horizonY + 70)}
          colors={[shade(m.mid[1], 0.96), palette.grassDark]}
        />
      </Rect>
      <Path path={geo.treeline} color={treelineTop} />
    </Group>
  );
}

export default memo(CityBackdrop);
