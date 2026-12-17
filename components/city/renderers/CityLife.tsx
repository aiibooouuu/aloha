import React, { memo } from 'react';
import { Circle, Group, Oval, Rect } from '@shopify/react-native-skia';

import { CITY_INK, CITY_PALETTES } from '../CityConfig';
import type { CityDepthItem, CitySeason, CityTimeOfDay } from '../CityTypes';
import { g } from '../rendering/skiaUtils';

const PHONE_BOXES: { id: string; col: number; row: number }[] = [
  { id: 'tel-1', col: 12.4, row: 10.2 },
  { id: 'tel-2', col: 18.4, row: 10.2 },
  { id: 'tel-3', col: 15.2, row: 14.4 },
  { id: 'tel-4', col: 22.6, row: 12.2 },
];

const POSTBOXES: { id: string; col: number; row: number }[] = [
  { id: 'post-1', col: 8.6, row: 10.2 },
  { id: 'post-2', col: 14.5, row: 7.4 },
  { id: 'post-3', col: 24.4, row: 12.2 },
  { id: 'post-4', col: 12.4, row: 18.3 },
];

const RedPhoneBox = memo(function RedPhoneBox({
  col,
  row,
  lit,
}: {
  col: number;
  row: number;
  lit: boolean;
}) {
  const p = g(col, row);
  return (
    <Group>
      <Oval x={p.x - 5.5} y={p.y - 2} width={11} height={4.5} color="#1E1610" opacity={0.26} />
      <Rect x={p.x - 4.2} y={p.y - 18} width={8.4} height={18} color="#C92A2A" />
      <Rect x={p.x - 4.2} y={p.y - 18} width={8.4} height={18} color={CITY_INK} style="stroke" strokeWidth={0.9} />
      <Rect x={p.x - 4.8} y={p.y - 19.8} width={9.6} height={2.4} color="#A61E1E" />
      <Rect x={p.x - 2.6} y={p.y - 15} width={5.2} height={9.8} color={lit ? '#FFE699' : '#AEDCE8'} />
      <Rect x={p.x - 0.5} y={p.y - 15} width={1} height={9.8} color="#C92A2A" />
    </Group>
  );
});

const RedPostbox = memo(function RedPostbox({
  col,
  row,
  season,
}: {
  col: number;
  row: number;
  season: CitySeason;
}) {
  const p = g(col, row);
  const palette = CITY_PALETTES[season];
  return (
    <Group>
      <Oval x={p.x - 4} y={p.y - 1.5} width={8} height={3.5} color="#1E1610" opacity={0.24} />
      <Rect x={p.x - 2.6} y={p.y - 11} width={5.2} height={11} color="#C92A2A" />
      <Circle cx={p.x} cy={p.y - 11} r={2.8} color="#A61E1E" />
      <Rect x={p.x - 1.8} y={p.y - 8.5} width={3.6} height={1.2} color="#2B211C" />
      {/* Small adjacent flower planter */}
      <Circle cx={p.x + 5.5} cy={p.y - 2.5} r={3.5} color={palette.leaf} />
      <Circle cx={p.x + 5.5} cy={p.y - 3.5} r={1.4} color={palette.flowers[0]} />
    </Group>
  );
});

export function getCityLifeDepthItems(
  season: CitySeason,
  timeOfDay: CityTimeOfDay,
): CityDepthItem[] {
  const lit = timeOfDay !== 'day';

  const booths: CityDepthItem[] = PHONE_BOXES.map((tb) => ({
    key: tb.id,
    depth: tb.col + tb.row,
    node: <RedPhoneBox col={tb.col} row={tb.row} lit={lit} />,
  }));

  const boxes: CityDepthItem[] = POSTBOXES.map((pb) => ({
    key: pb.id,
    depth: pb.col + pb.row,
    node: <RedPostbox col={pb.col} row={pb.row} season={season} />,
  }));

  return [...booths, ...boxes];
}
