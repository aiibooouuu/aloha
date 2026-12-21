import React, { memo } from 'react';
import { Circle, Group, Oval, Path } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import { CITY_INK, CITY_PALETTES, CITY_SHADOW_VECTORS } from '../CityConfig';
import type { CityDepthItem, CitySeason, CityTimeOfDay } from '../CityTypes';
import {
  addOval,
  addPoly,
  figure8Clearance,
  g,
  mkPath,
  polyPath,
  rnd,
  shade,
} from '../rendering/skiaUtils';

export type VegetationKind = 'oak' | 'ornamental' | 'pine' | 'bush';

export type VegetationSpec = {
  id: string;
  kind: VegetationKind;
  col: number;
  row: number;
  scale?: number;
};

export const CITY_VEGETATION: VegetationSpec[] = [
  // Upper NW Lobe (Home, Conservatory, Governor)
  { id: 'v-home-1', kind: 'ornamental', col: 4.5, row: 7.3, scale: 1.02 },
  { id: 'v-home-2', kind: 'bush', col: 8.4, row: 7.2, scale: 1.05 },
  { id: 'v-home-4', kind: 'oak', col: 8.7, row: 3.4, scale: 1.08 },
  { id: 'v-n-1', kind: 'ornamental', col: 14.4, row: 3.2, scale: 0.96 },
  { id: 'v-n-2', kind: 'ornamental', col: 17.5, row: 3.2, scale: 0.96 },
  // Around Aloha Square Waist
  { id: 'v-sq-1', kind: 'ornamental', col: 12.4, row: 9.4, scale: 0.95 },
  { id: 'v-sq-2', kind: 'ornamental', col: 18.6, row: 9.4, scale: 0.95 },
  { id: 'v-sq-3', kind: 'ornamental', col: 12.4, row: 14.4, scale: 0.95 },
  { id: 'v-sq-4', kind: 'ornamental', col: 18.4, row: 14.3, scale: 0.95 },
  // Community Garden (3,16) 5x4
  { id: 'v-gd-1', kind: 'oak', col: 2.3, row: 16.5, scale: 1.15 },
  { id: 'v-gd-2', kind: 'ornamental', col: 3.6, row: 16.6, scale: 1.02 },
  { id: 'v-gd-3', kind: 'ornamental', col: 7.3, row: 16.4, scale: 0.98 },
  { id: 'v-gd-4', kind: 'pine', col: 2.2, row: 19.4, scale: 1.15 },
  { id: 'v-gd-5', kind: 'bush', col: 6.9, row: 19.3, scale: 1.1 },
  // NE Splash Lake Botanical Cove
  { id: 'v-lk-1', kind: 'ornamental', col: 30.6, row: 1.4, scale: 1.08 },
  { id: 'v-lk-2', kind: 'oak', col: 35.4, row: 1.8, scale: 1.12 },
  { id: 'v-lk-3', kind: 'ornamental', col: 35.5, row: 7.2, scale: 1.04 },
  { id: 'v-lk-4', kind: 'bush', col: 30.8, row: 7.6, scale: 1.12 },
  { id: 'v-lk-5', kind: 'bush', col: 33.4, row: 8.6, scale: 1.14 },
  // Around Residential Estate & University
  { id: 'v-re-1', kind: 'ornamental', col: 10.6, row: 19.4, scale: 1.02 },
  { id: 'v-re-2', kind: 'oak', col: 10.6, row: 21.8, scale: 1.05 },
  { id: 'v-uni-1', kind: 'ornamental', col: 25.4, row: 19.3, scale: 0.94 },
  { id: 'v-uni-2', kind: 'pine', col: 29.4, row: 23.4, scale: 1.1 },
  { id: 'v-wm-1', kind: 'oak', col: 7.4, row: 24.4, scale: 1.08 },
];

const OakTree = memo(function OakTree({
  spec,
  season,
  timeOfDay,
}: {
  spec: VegetationSpec;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const palette = CITY_PALETTES[season];
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const p = g(spec.col, spec.row);
  const s = spec.scale ?? 1;
  const winter = season === 'winter';

  const trunk = polyPath([
    { x: p.x - 5.2 * s, y: p.y + 1.5 * s },
    { x: p.x + 5.2 * s, y: p.y + 1.5 * s },
    { x: p.x + 3.2 * s, y: p.y - 24 * s },
    { x: p.x - 3.2 * s, y: p.y - 24 * s },
  ]);

  return (
    <Group>
      <Oval
        x={p.x - 18 * s + sv.offsetX * 0.45}
        y={p.y - 5 * s + sv.offsetY * 0.35}
        width={40 * s}
        height={17 * s}
        color={sv.color}
        opacity={sv.opacity}
      />
      <Path path={trunk} color="#754D34" />
      <Path path={trunk} color={CITY_INK} style="stroke" strokeWidth={0.9} opacity={0.55} />
      <Circle cx={p.x + 10 * s} cy={p.y - 29 * s} r={12 * s} color={palette.leafDark} />
      <Circle cx={p.x - 10 * s} cy={p.y - 29 * s} r={12 * s} color={palette.leaf} />
      <Circle cx={p.x} cy={p.y - 36 * s} r={16.5 * s} color={palette.leaf} />
      <Circle cx={p.x - 6 * s} cy={p.y - 40 * s} r={11 * s} color={palette.leafLight} />
      <Circle cx={p.x + 6 * s} cy={p.y - 37 * s} r={9 * s} color={palette.leafLight} opacity={0.85} />
      <Circle
        cx={p.x - 4 * s}
        cy={p.y - 45 * s}
        r={6 * s}
        color={winter ? '#FFFFFF' : shade(palette.leafLight, 1.15)}
        opacity={winter ? 0.85 : 0.72}
      />
      <Circle cx={p.x} cy={p.y - 36 * s} r={16.5 * s} color={CITY_INK} style="stroke" strokeWidth={1.1} opacity={0.45} />
    </Group>
  );
});

const OrnamentalTree = memo(function OrnamentalTree({
  spec,
  season,
  timeOfDay,
}: {
  spec: VegetationSpec;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const palette = CITY_PALETTES[season];
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const p = g(spec.col, spec.row);
  const s = spec.scale ?? 1;
  const canopy =
    season === 'summer'
      ? palette.leafAccent
      : season === 'autumn'
        ? palette.leafLight
        : palette.leaf;

  const trunk = polyPath([
    { x: p.x - 3.8 * s, y: p.y + 1 * s },
    { x: p.x + 3.8 * s, y: p.y + 1 * s },
    { x: p.x + 2.2 * s, y: p.y - 21 * s },
    { x: p.x - 2.2 * s, y: p.y - 21 * s },
  ]);

  return (
    <Group>
      <Oval
        x={p.x - 14 * s + sv.offsetX * 0.4}
        y={p.y - 4 * s + sv.offsetY * 0.3}
        width={30 * s}
        height={13 * s}
        color={sv.color}
        opacity={sv.opacity}
      />
      {(season === 'summer' || season === 'autumn') && (
        <Group opacity={0.75}>
          <Circle cx={p.x - 10 * s} cy={p.y + 3 * s} r={1.8 * s} color={canopy} />
          <Circle cx={p.x + 9 * s} cy={p.y + 1 * s} r={1.6 * s} color={canopy} />
          <Circle cx={p.x - 4 * s} cy={p.y + 5 * s} r={1.5 * s} color={shade(canopy, 1.15)} />
        </Group>
      )}
      <Path path={trunk} color="#78533E" />
      <Circle cx={p.x + 8 * s} cy={p.y - 25 * s} r={9.5 * s} color={shade(canopy, 0.84)} />
      <Circle cx={p.x - 8 * s} cy={p.y - 26 * s} r={9.5 * s} color={canopy} />
      <Circle cx={p.x} cy={p.y - 32 * s} r={13.5 * s} color={canopy} />
      <Circle cx={p.x - 4 * s} cy={p.y - 36 * s} r={8.5 * s} color={shade(canopy, 1.14)} />
      <Circle cx={p.x - 2 * s} cy={p.y - 40 * s} r={4.5 * s} color="#FFFFFF" opacity={season === 'winter' ? 0.85 : 0.35} />
      <Circle cx={p.x} cy={p.y - 32 * s} r={13.5 * s} color={CITY_INK} style="stroke" strokeWidth={1.0} opacity={0.42} />
    </Group>
  );
});

const PineTree = memo(function PineTree({
  spec,
  season,
  timeOfDay,
}: {
  spec: VegetationSpec;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const palette = CITY_PALETTES[season];
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const p = g(spec.col, spec.row);
  const s = spec.scale ?? 1;
  const winter = season === 'winter';

  const trunk = polyPath([
    { x: p.x - 4 * s, y: p.y + 1 * s },
    { x: p.x + 4 * s, y: p.y + 1 * s },
    { x: p.x + 2.5 * s, y: p.y - 15 * s },
    { x: p.x - 2.5 * s, y: p.y - 15 * s },
  ]);
  const t1 = polyPath([
    { x: p.x - 18 * s, y: p.y - 12 * s },
    { x: p.x, y: p.y - 36 * s },
    { x: p.x + 18 * s, y: p.y - 12 * s },
  ]);
  const t2 = polyPath([
    { x: p.x - 15 * s, y: p.y - 25 * s },
    { x: p.x, y: p.y - 49 * s },
    { x: p.x + 15 * s, y: p.y - 25 * s },
  ]);
  const t3 = polyPath([
    { x: p.x - 11 * s, y: p.y - 38 * s },
    { x: p.x, y: p.y - 60 * s },
    { x: p.x + 11 * s, y: p.y - 38 * s },
  ]);

  return (
    <Group>
      <Oval
        x={p.x - 15 * s + sv.offsetX * 0.45}
        y={p.y - 4 * s + sv.offsetY * 0.35}
        width={34 * s}
        height={14 * s}
        color={sv.color}
        opacity={sv.opacity}
      />
      <Path path={trunk} color="#593B28" />
      <Path path={t1} color={shade(palette.pine, 0.78)} />
      <Path path={t2} color={palette.pine} />
      <Path path={t3} color={shade(palette.pine, 1.2)} />
      <Path path={t1} color={CITY_INK} style="stroke" strokeWidth={0.95} opacity={0.45} />
      <Path path={t2} color={CITY_INK} style="stroke" strokeWidth={0.95} opacity={0.45} />
      <Path path={t3} color={CITY_INK} style="stroke" strokeWidth={0.95} opacity={0.45} />
      {winter && <Path path={t3} color="#FFFFFF" opacity={0.8} />}
    </Group>
  );
});

const BushNode = memo(function BushNode({ spec, season }: { spec: VegetationSpec; season: CitySeason }) {
  const palette = CITY_PALETTES[season];
  const p = g(spec.col, spec.row);
  const s = spec.scale ?? 1;
  return (
    <Group>
      <Oval x={p.x - 13 * s} y={p.y - 2 * s} width={26 * s} height={10 * s} color="#1A2918" opacity={0.2} />
      <Circle cx={p.x - 6.5 * s} cy={p.y - 5.5 * s} r={7.5 * s} color={palette.leafDark} />
      <Circle cx={p.x + 6.5 * s} cy={p.y - 5 * s} r={7.2 * s} color={palette.leaf} />
      <Circle cx={p.x} cy={p.y - 9.5 * s} r={8.4 * s} color={palette.leafLight} />
      {(season === 'summer' || season === 'monsoon') && (
        <>
          <Circle cx={p.x - 3.5 * s} cy={p.y - 9 * s} r={2.0 * s} color={palette.flowers[0]} />
          <Circle cx={p.x + 4.2 * s} cy={p.y - 7 * s} r={1.8 * s} color={palette.flowers[1]} />
        </>
      )}
    </Group>
  );
});

/* ============================================================================
   COHESIVE FIGURE-8 WOODLAND & PINE FOREST BOUNDARY (Zero Polka-Dot Blobs!)
   Continuous deep undergrowth canopy carpet + overlapping tall conifers & oaks
   sculpted organically around the Figure-8 town contour!
   ============================================================================ */
type WoodlandGeo = {
  underFloor: SkPath;
  canopyDark: SkPath;
  canopyMid: SkPath;
  canopyLight: SkPath;
  trunks: SkPath;
  pineDark: SkPath;
  pineMid: SkPath;
  pineTop: SkPath;
};

let woodlandCache: WoodlandGeo | null = null;

function getBoundaryWoodlandGeo(): WoodlandGeo {
  if (woodlandCache) return woodlandCache;

  const underFloor = mkPath();
  const canopyDark = mkPath();
  const canopyMid = mkPath();
  const canopyLight = mkPath();
  const trunks = mkPath();
  const pineDark = mkPath();
  const pineMid = mkPath();
  const pineTop = mkPath();

  const points: { col: number; row: number; seed: number; dist: number }[] = [];

  for (let col = -9; col <= 44; col += 1.85) {
    for (let row = -10; row <= 35; row += 1.85) {
      const dist = figure8Clearance(col, row);
      if (dist < 0.35 || dist > 8.6) continue;

      const seed = (col + 50) * 37.3 + (row + 50) * 83.1;
      points.push({
        col: col + (rnd(seed + 5) - 0.5) * 1.15,
        row: row + (rnd(seed + 11) - 0.5) * 1.15,
        seed,
        dist,
      });
    }
  }

  points.sort((a, b) => a.col + a.row - (b.col + b.row));

  points.forEach(({ col, row, seed }) => {
    const p = g(col, row);
    const s = 1.2 + rnd(seed + 17) * 0.55;

    // Continuous overlapping forest-floor undergrowth (eliminates polka-dot gaps!)
    addOval(underFloor, p.x, p.y + 2 * s, 38 * s, 20 * s);

    const roll = rnd(seed + 29);
    if (roll < 0.58) {
      // Tall layered woodland conifer pine
      addPoly(trunks, [
        { x: p.x - 3.5 * s, y: p.y + 1 },
        { x: p.x + 3.5 * s, y: p.y + 1 },
        { x: p.x + 3.5 * s, y: p.y - 16 * s },
        { x: p.x - 3.5 * s, y: p.y - 16 * s },
      ]);
      addPoly(pineDark, [
        { x: p.x - 23 * s, y: p.y - 13 * s },
        { x: p.x, y: p.y - 42 * s },
        { x: p.x + 23 * s, y: p.y - 13 * s },
      ]);
      addPoly(pineMid, [
        { x: p.x - 18 * s, y: p.y - 27 * s },
        { x: p.x, y: p.y - 56 * s },
        { x: p.x + 18 * s, y: p.y - 27 * s },
      ]);
      addPoly(pineTop, [
        { x: p.x - 12 * s, y: p.y - 42 * s },
        { x: p.x, y: p.y - 68 * s },
        { x: p.x + 12 * s, y: p.y - 42 * s },
      ]);
    } else {
      // Full rounded multi-cluster deciduous tree canopy
      canopyDark.addCircle(p.x + 12 * s, p.y - 16 * s, 18 * s);
      canopyDark.addCircle(p.x - 12 * s, p.y - 14 * s, 17 * s);
      canopyMid.addCircle(p.x, p.y - 24 * s, 21 * s);
      canopyLight.addCircle(p.x - 7 * s, p.y - 28 * s, 13 * s);
    }
  });

  woodlandCache = {
    underFloor: underFloor.build(),
    canopyDark: canopyDark.build(),
    canopyMid: canopyMid.build(),
    canopyLight: canopyLight.build(),
    trunks: trunks.build(),
    pineDark: pineDark.build(),
    pineMid: pineMid.build(),
    pineTop: pineTop.build(),
  };
  return woodlandCache;
}

export const CityBoundaryForest = memo(function CityBoundaryForest({
  season,
}: {
  season: CitySeason;
}) {
  const palette = CITY_PALETTES[season];
  const geo = getBoundaryWoodlandGeo();

  return (
    <Group>
      {/* Continuous seamless forest-floor carpet */}
      <Path path={geo.underFloor} color={shade(palette.leafDark, 0.85)} opacity={0.92} />
      {/* Layered woodland oaks */}
      <Path path={geo.canopyDark} color={palette.leafDark} />
      <Path path={geo.canopyMid} color={palette.leaf} />
      <Path path={geo.canopyLight} color={palette.leafLight} />
      {/* Tall evergreen pines */}
      <Path path={geo.trunks} color="#523624" />
      <Path path={geo.pineDark} color={shade(palette.pine, 0.78)} />
      <Path path={geo.pineMid} color={palette.pine} />
      <Path
        path={geo.pineTop}
        color={season === 'winter' ? '#EDF5F7' : shade(palette.pine, 1.22)}
      />
    </Group>
  );
});

const CityGroundVegetation = memo(function CityGroundVegetation({ season }: { season: CitySeason }) {
  const palette = CITY_PALETTES[season];
  const hedge = mkPath();
  [
    [4.6, 4.0],
    [4.6, 5.0],
    [4.6, 6.0],
    [8.2, 4.0],
    [8.2, 5.0],
    [8.2, 6.0],
    // Neat landscaped hedge trim framing the front of Residential Estate (row 18.4)
    [11.6, 18.5],
    [12.3, 18.5],
    [19.7, 18.5],
    [20.4, 18.5],
  ].forEach(([c, r]) => {
    const p = g(c, r);
    addOval(hedge, p.x, p.y - 2, 8.5, 5);
  });

  return <Path path={hedge.build()} color={palette.leafDark} />;
});

export function getVegetationDepthItems(
  season: CitySeason,
  timeOfDay: CityTimeOfDay = 'day',
): CityDepthItem[] {
  return CITY_VEGETATION.map((spec) => ({
    key: spec.id,
    depth: spec.col + spec.row,
    node:
      spec.kind === 'oak' ? (
        <OakTree spec={spec} season={season} timeOfDay={timeOfDay} />
      ) : spec.kind === 'ornamental' ? (
        <OrnamentalTree spec={spec} season={season} timeOfDay={timeOfDay} />
      ) : spec.kind === 'pine' ? (
        <PineTree spec={spec} season={season} timeOfDay={timeOfDay} />
      ) : (
        <BushNode spec={spec} season={season} />
      ),
  }));
}

export default CityGroundVegetation;
