import React, { memo } from 'react';
import {
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Skia,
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

function buildRange(seed: number, base: number, minH: number, maxH: number, step: number): Range {
  const left = mkPath();
  const right = mkPath();
  const snow = mkPath();
  const body = mkPath();
  addPoly(body, [
    { x: -2100, y: base },
    { x: 2300, y: base },
    { x: 2300, y: base + 1000 },
    { x: -2100, y: base + 1000 },
  ]);
  let x = -2000;
  let i = 0;
  while (x < 2200) {
    const h = minH + rnd(seed + i * 3.1) * (maxH - minH);
    const w = step * (0.7 + rnd(seed + i * 5.3) * 0.5);
    const py = base - h;
    addPoly(left, [{ x: x - w, y: base }, { x, y: py }, { x, y: base }]);
    addPoly(right, [{ x, y: py }, { x: x + w, y: base }, { x, y: base }]);
    const f = 0.3;
    addPoly(snow, [
      { x, y: py },
      { x: x + w * f, y: py + h * f },
      { x: x + w * f * 0.45, y: py + h * f * 0.7 },
      { x, y: py + h * f * 1.15 },
      { x: x - w * f * 0.5, y: py + h * f * 0.72 },
      { x: x - w * f, y: py + h * f },
    ]);
    x += step * (0.75 + rnd(seed + i * 7.7) * 0.5);
    i++;
  }
  return {
    left: left.build(),
    right: right.build(),
    snow: snow.build(),
    body: body.build(),
  };
}

type Geo = {
  far: Range;
  mid: Range;
  hills: SkPath;
  treeline: SkPath;
  cloudBody: SkPath;
  cloudShadow: SkPath;
  stars: SkPath;
  starsBright: SkPath;
  birds: SkPath;
};

let cache: Geo | null = null;

function getGeo(): Geo {
  if (cache) return cache;
  const treeline = mkPath();
  for (let x = -2000, i = 0; x < 2200; x += 20, i++) {
    const h = 34 + rnd(i * 2.3) * 36;
    const y = 470 + rnd(i * 9.1) * 16;
    addPoly(treeline, [{ x: x - 12, y }, { x, y: y - h }, { x: x + 12, y }]);
  }

  const cloudBody = mkPath();
  const cloudShadow = mkPath();
  const clouds: [number, number, number][] = [
    [-700, -330, 1.1],
    [-100, -470, 0.9],
    [650, -380, 1.3],
    [1300, -250, 1.0],
    [1750, -430, 0.8],
    [-1250, -200, 0.9],
  ];
  clouds.forEach(([cx, cy, s]) => {
    const parts: [number, number, number][] = [
      [-0.6, 0, 0.55],
      [-0.1, -0.35, 0.7],
      [0.5, -0.1, 0.6],
      [0.95, 0.1, 0.45],
    ];
    parts.forEach(([dx, dy, r]) => {
      cloudBody.addCircle(cx + dx * 60 * s, cy + dy * 60 * s, r * 60 * s);
      cloudShadow.addCircle(cx + dx * 60 * s, cy + dy * 60 * s + 9, r * 60 * s);
    });
    addOval(cloudBody, cx + 20 * s, cy + 22 * s, 82 * s, 20 * s);
    addOval(cloudShadow, cx + 20 * s, cy + 30 * s, 82 * s, 20 * s);
  });

  const stars = mkPath();
  const starsBright = mkPath();
  for (let i = 0; i < 85; i++) {
    const sx = -1700 + rnd(i * 1.7) * 3800;
    const sy = -640 + rnd(i * 4.9) * 760;
    const sr = 1 + rnd(i * 8.8) * 1.8;
    (i % 5 === 0 ? starsBright : stars).addCircle(sx, sy, sr);
  }

  const birds = mkPath();
  for (let i = 0; i < 6; i++) {
    const bx = -450 + rnd(i * 3.3) * 1650;
    const by = -250 + rnd(i * 6.1) * 200;
    birds.moveTo(bx - 11, by);
    birds.quadTo(bx - 5, by - 8, bx, by);
    birds.quadTo(bx + 5, by - 8, bx + 11, by);
  }

  const hills =
    Skia.Path.MakeFromSVGString(
      'M -2000 500 Q -1500 190 -950 450 Q -400 190 150 440 Q 650 200 1150 440 Q 1700 220 2300 480 L 2300 900 L -2000 900 Z',
    ) ?? mkPath().build();

  cache = {
    far: buildRange(11, 290, 300, 560, 330),
    mid: buildRange(47, 390, 150, 300, 270),
    hills,
    treeline: treeline.build(),
    cloudBody: cloudBody.build(),
    cloudShadow: cloudShadow.build(),
    stars: stars.build(),
    starsBright: starsBright.build(),
    birds: birds.build(),
  };
  return cache;
}

type Props = {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
};

function CityBackdrop({ season, timeOfDay }: Props) {
  const geo = getGeo();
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
        : 'rgba(46,86,58,0.55)';
  const treelineBottom =
    season === 'autumn'
      ? 'rgba(136,78,44,0.14)'
      : season === 'winter'
        ? 'rgba(128,150,152,0.14)'
        : 'rgba(46,86,58,0.15)';

  return (
    <Group>
      {/* Celestial body */}
      {night ? (
        <>
          <Path path={geo.stars} color="#FFFFFF" opacity={0.72} />
          <Path path={geo.starsBright} color="#FFF4D1" opacity={0.95} />
          <Circle cx={520} cy={-300} r={175}>
            <RadialGradient
              c={vec(520, -300)}
              r={175}
              colors={['rgba(190,205,255,0.36)', 'rgba(190,205,255,0)']}
            />
          </Circle>
          <Circle cx={520} cy={-300} r={36} color="#F4F1E1" />
          <Circle cx={508} cy={-310} r={7} color="#DCD8C6" opacity={0.7} />
          <Circle cx={532} cy={-288} r={5} color="#DCD8C6" opacity={0.7} />
        </>
      ) : sunset ? (
        <>
          <Circle cx={-650} cy={40} r={290}>
            <RadialGradient
              c={vec(-650, 40)}
              r={290}
              colors={['rgba(255,170,90,0.72)', 'rgba(255,170,90,0)']}
            />
          </Circle>
          <Circle cx={-650} cy={40} r={64} color="#FFB26B" />
        </>
      ) : (
        <>
          <Circle cx={180} cy={-250} r={230}>
            <RadialGradient
              c={vec(180, -250)}
              r={230}
              colors={[
                monsoon ? 'rgba(235,242,245,0.45)' : 'rgba(255,244,200,0.72)',
                'rgba(255,244,200,0)',
              ]}
            />
          </Circle>
          <Circle cx={180} cy={-250} r={52} color={monsoon ? '#ECF1F3' : '#FFF4C8'} />
        </>
      )}

      {/* Clouds */}
      <Path path={geo.cloudShadow} color={cloudShadow} opacity={night ? 0.5 : monsoon ? 0.85 : 0.7} />
      <Path path={geo.cloudBody} color={cloudColor} opacity={night ? 0.6 : monsoon ? 0.94 : 0.92} />

      {/* Distant mountain range */}
      <Path path={geo.far.body} color={m.far[1]} />
      <Path path={geo.far.left} color={m.far[0]} />
      <Path path={geo.far.right} color={m.far[1]} />
      <Path path={geo.far.snow} color={m.snow} opacity={m.snowOpacity} />
      <Path path={geo.far.body} opacity={monsoon ? 0.45 : 0.35}>
        <LinearGradient
          start={vec(0, 120)}
          end={vec(0, 300)}
          colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)']}
        />
      </Path>

      {/* Nearer mountain range */}
      <Path path={geo.mid.body} color={m.mid[1]} />
      <Path path={geo.mid.left} color={m.mid[0]} />
      <Path path={geo.mid.right} color={m.mid[1]} />
      <Path path={geo.mid.snow} color={m.snow} opacity={m.snowOpacity * 0.55} />

      {/* Daytime birds (hidden in monsoon rain) */}
      {timeOfDay === 'day' && !monsoon && (
        <Path
          path={geo.birds}
          color="#3D4A56"
          style="stroke"
          strokeWidth={2}
          strokeCap="round"
          opacity={0.68}
        />
      )}

      {/* Rolling hills & forest line */}
      <Path path={geo.hills}>
        <LinearGradient
          start={vec(0, 180)}
          end={vec(0, 900)}
          colors={[shade(m.mid[1], 0.95), palette.grassDark]}
        />
      </Path>
      <Path path={geo.treeline}>
        <LinearGradient start={vec(0, 430)} end={vec(0, 520)} colors={[treelineTop, treelineBottom]} />
      </Path>
    </Group>
  );
}

export default memo(CityBackdrop);
