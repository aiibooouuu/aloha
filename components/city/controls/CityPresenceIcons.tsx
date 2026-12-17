import React, { memo, useMemo } from 'react';
import Svg, { Path, SvgUri } from 'react-native-svg';

import {
  getMoodBlobatarUri,
  type CityMoodOption,
} from '../data/cityActivities';
import type { CityBuildingKind } from '../CityTypes';

/* -------------------------------------------------------------------------- */
/*  Blobatar Mood Icon (matches Diary & Diary List)                           */
/* -------------------------------------------------------------------------- */

export const MoodBlobatar = memo(function MoodBlobatar({
  mood,
  size = 28,
}: {
  mood: CityMoodOption;
  size?: number;
}) {
  return <SvgUri uri={getMoodBlobatarUri(mood, Math.max(64, size * 2))} width={size} height={size} />;
});

/* -------------------------------------------------------------------------- */
/*  Crisp Pixelated SVG Icons (No Emojis!)                                    */
/* -------------------------------------------------------------------------- */

const PIXEL_GRIDS: Record<string, string[]> = {
  home: [
    '....#....',
    '...###...',
    '..#####..',
    '.#######.',
    '#########',
    '.##...##.',
    '.##.#.##.',
    '.##.#.##.',
    '.#######.',
  ],
  exercise: [
    '.........',
    '.#.....#.',
    '##.....##',
    '###...###',
    '#########',
    '###...###',
    '##.....##',
    '.#.....#.',
    '.........',
  ],
  music: [
    '...######',
    '...#....#',
    '...#....#',
    '...#....#',
    '...#..###',
    '.###.####',
    '####..##.',
    '.##......',
    '.........',
  ],
  garden: [
    '.....###.',
    '...#####.',
    '..######.',
    '.###.#...',
    '.##..#...',
    '....#....',
    '....#....',
    '..#####..',
    '.#######.',
  ],
  hangout: [
    '...###...',
    '..#####..',
    '...###...',
    '.#######.',
    '#########',
    '.#..#..#.',
    '.#..#..#.',
    '###.#.###',
    '.........',
  ],
  apartment: [
    '.#######.',
    '.#.#.#.#.',
    '.#######.',
    '.#.#.#.#.',
    '.#######.',
    '.#.#.#.#.',
    '.###.###.',
    '.##...##.',
    '.#######.',
  ],
  cafe: [
    '..#..#...',
    '....#....',
    '.######..',
    '.#....###',
    '.#....#.#',
    '.#....###',
    '.######..',
    '########.',
    '.........',
  ],
  library: [
    '.#######.',
    '##..#..##',
    '#.#.#.#.#',
    '#.#.#.#.#',
    '#.#.#.#.#',
    '#.#.#.#.#',
    '##..#..##',
    '.#######.',
    '.........',
  ],
  market: [
    '..#####..',
    '.#.....#.',
    '#########',
    '#.#.#.#.#',
    '#.#####.#',
    '.#.#.#.#.',
    '.#######.',
    '.........',
    '.........',
  ],
  transit: [
    '..#####..',
    '.#######.',
    '.#.#.#.#.',
    '.#######.',
    '.#######.',
    '.#.....#.',
    '.#######.',
    '..#...#..',
    '.........',
  ],
  playground: [
    '..#...#..',
    '.#######.',
    '.#..#..#.',
    '.#..#..#.',
    '.#..#..#.',
    '.#.##..#.',
    '.#..#..#.',
    '###...###',
    '.........',
  ],
  civic: [
    '....#....',
    '...###...',
    '.#######.',
    '#########',
    '.#.#.#.#.',
    '.#.#.#.#.',
    '.#.#.#.#.',
    '#########',
    '.........',
  ],
  shop: [
    '.#######.',
    '#########',
    '#.#.#.#.#',
    '.#######.',
    '.#.....#.',
    '.#.##..#.',
    '.#.##..#.',
    '.#######.',
    '.........',
  ],
  landmark: [
    '....#....',
    '...###...',
    '...#.#...',
    '..#####..',
    '..#...#..',
    '..#.#.#..',
    '.#######.',
    '#########',
    '.........',
  ],
};

function buildPixelPath(rows: string[], cellSize: number): string {
  let d = '';
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      if (row[x] === '#') {
        let run = 1;
        while (x + run < row.length && row[x + run] === '#') run++;
        d += `M${x * cellSize} ${y * cellSize}h${run * cellSize}v${cellSize}h-${run * cellSize}Z`;
        x += run;
      } else {
        x++;
      }
    }
  }
  return d;
}

export const PixelActivityIcon = memo(function PixelActivityIcon({
  id,
  size = 18,
  color = '#2B211C',
}: {
  id: string;
  size?: number;
  color?: string;
}) {
  const grid = PIXEL_GRIDS[id] ?? PIXEL_GRIDS.hangout;
  const d = useMemo(() => buildPixelPath(grid, 2), [grid]);
  const viewSize = grid[0].length * 2;

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${viewSize} ${viewSize}`}>
      <Path d={d} fill={color} />
    </Svg>
  );
});

export const PixelBuildingIcon = memo(function PixelBuildingIcon({
  kind,
  size = 24,
  color = '#2B211C',
}: {
  kind: CityBuildingKind;
  size?: number;
  color?: string;
}) {
  const iconKey = kind === 'square' ? 'hangout' : kind;
  return <PixelActivityIcon id={iconKey} size={size} color={color} />;
});
