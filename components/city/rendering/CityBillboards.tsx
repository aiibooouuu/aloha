import React, { memo, useMemo } from 'react';
import { Circle, Group, Path, Rect } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import { CITY_INK } from '../CityConfig';
import type { CityTimeOfDay } from '../CityTypes';
import { mkPath, shade } from './skiaUtils';

export type BillboardIconKind =
  | 'music'
  | 'barbell'
  | 'books'
  | 'university'
  | 'hospital'
  | 'home'
  | 'crown'
  | 'bakery'
  | 'market'
  | 'leaf'
  | 'crescent';

/**
 * 9x7 pixel-art icon bitmaps ('#' = primary ink/color, '+' = secondary accent).
 * Drawn as crisp miniature pixel squares inside each building's billboard!
 */
const PIXEL_ICONS: Record<BillboardIconKind, string[]> = {
  music: [
    '....#####',
    '....#...#',
    '....#...#',
    '....#...#',
    '..###.###',
    '.###.###.',
    '..#...#..',
  ],
  barbell: [
    '.........',
    '.#.....#.',
    '##.....##',
    '#########',
    '##.....##',
    '.#.....#.',
    '.........',
  ],
  books: [
    '.###.###.',
    '##+##+##+',
    '#+++#+++#',
    '#+++#+++#',
    '####+####',
    '##+++++##',
    '#########',
  ],
  university: [
    '....#....',
    '..#####..',
    '#########',
    '..#####..',
    '..#+++#.#',
    '..#####.#',
    '........#',
  ],
  hospital: [
    '...###...',
    '...###...',
    '.#######.',
    '.#######.',
    '.#######.',
    '...###...',
    '...###...',
  ],
  home: [
    '....#....',
    '...###...',
    '..#####..',
    '.#######.',
    '..##+##..',
    '..##+##..',
    '..#####..',
  ],
  crown: [
    '.........',
    '#...#...#',
    '##.###.##',
    '#########',
    '#+#####+#',
    '#########',
    '.........',
  ],
  bakery: [
    '...#.#...',
    '.........',
    '.######..',
    '.#++++##.',
    '.#++++#.#',
    '.######..',
    '..####...',
  ],
  market: [
    '...###...',
    '..#...#..',
    '.#######.',
    '.#+###+#.',
    '..#####..',
    '..#+#..',
    '...###...',
  ],
  leaf: [
    '.....###.',
    '...#####.',
    '..###+##.',
    '.###+##..',
    '.##+##...',
    '..#+#....',
    '.#.......',
  ],
  crescent: [
    '...####..',
    '..###....',
    '.###..+..',
    '.###.+++.',
    '.###..+..',
    '..###....',
    '...####..',
  ],
};

type Props = {
  x: number;
  y: number;
  icon: BillboardIconKind;
  bgColor: string;
  fgColor: string;
  accentColor?: string;
  timeOfDay: CityTimeOfDay;
  scale?: number;
};

/**
 * Rooftop / facade Township-style pixelated signboard on twin metal posts.
 * Backlit with a warm glow at sunset and night so landmarks read clearly from afar.
 */
function CityBillboard({
  x,
  y,
  icon,
  bgColor,
  fgColor,
  accentColor = '#FFE28A',
  timeOfDay,
  scale = 1,
}: Props) {
  const lit = timeOfDay !== 'day';
  const isNight = timeOfDay === 'night';

  const geo = useMemo(() => {
    const px = 2.6 * scale;
    const cols = 9;
    const rows = 7;
    const boardW = cols * px + 8 * scale;
    const boardH = rows * px + 7 * scale;
    const bx = x - boardW / 2;
    const by = y - boardH - 7 * scale;

    const primaryPath = mkPath();
    const accentPath = mkPath();
    const grid = PIXEL_ICONS[icon];
    const startX = bx + 4 * scale;
    const startY = by + 3.5 * scale;

    for (let r = 0; r < grid.length; r++) {
      const rowStr = grid[r];
      for (let c = 0; c < rowStr.length; c++) {
        const ch = rowStr[c];
        if (ch === '.') continue;
        const target = ch === '+' ? accentPath : primaryPath;
        target.addRect({
          x: startX + c * px,
          y: startY + r * px,
          width: px + 0.15,
          height: px + 0.15,
        });
      }
    }

    return {
      bx,
      by,
      boardW,
      boardH,
      primaryPath: primaryPath.build(),
      accentPath: accentPath.build(),
    };
  }, [x, y, icon, scale]);

  const postH = 9 * scale;

  return (
    <Group>
      {/* Night / sunset illuminated backlight halo */}
      {lit && (
        <Circle
          cx={x}
          cy={geo.by + geo.boardH / 2}
          r={geo.boardW * (isNight ? 0.85 : 0.65)}
          color={isNight ? '#FFE599' : '#FFD48A'}
          opacity={isNight ? 0.28 : 0.18}
        />
      )}

      {/* Twin iron mounting posts */}
      <Rect x={x - geo.boardW * 0.28} y={y - postH} width={2.2 * scale} height={postH} color="#3B3530" />
      <Rect x={x + geo.boardW * 0.28 - 2.2 * scale} y={y - postH} width={2.2 * scale} height={postH} color="#3B3530" />

      {/* Outer sign backing frame (3D depth lip) */}
      <Rect
        x={geo.bx - 1.5}
        y={geo.by - 1.5}
        width={geo.boardW + 3}
        height={geo.boardH + 3.5}
        color={shade(bgColor, 0.55)}
      />
      {/* Main sign face */}
      <Rect
        x={geo.bx}
        y={geo.by}
        width={geo.boardW}
        height={geo.boardH}
        color={lit ? shade(bgColor, 1.12) : bgColor}
      />
      {/* Crisp ink border */}
      <Rect
        x={geo.bx}
        y={geo.by}
        width={geo.boardW}
        height={geo.boardH}
        color={CITY_INK}
        style="stroke"
        strokeWidth={1.15}
      />

      {/* Crisp pixelated emblem */}
      <Path path={geo.primaryPath} color={fgColor} />
      <Path path={geo.accentPath} color={accentColor} />

      {/* Twin miniature top floodlight lamps on the billboard */}
      <Circle cx={geo.bx + 4 * scale} cy={geo.by - 1.2} r={1.8 * scale} color={lit ? '#FFF7C2' : '#7A7268'} />
      <Circle cx={geo.bx + geo.boardW - 4 * scale} cy={geo.by - 1.2} r={1.8 * scale} color={lit ? '#FFF7C2' : '#7A7268'} />
    </Group>
  );
}

export default memo(CityBillboard);
