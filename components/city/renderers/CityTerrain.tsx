import React, { memo } from 'react';
import { Group, Path } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import { CITY_PALETTES } from '../CityConfig';
import { CITY_GRID } from '../CityCoordinates';
import type { CitySeason } from '../CityTypes';
import {
  addGridRect,
  addOval,
  figure8Clearance,
  g,
  isBlocked,
  isNearRoad,
  mkPath,
  polyPath,
  rnd,
  shade,
} from '../rendering/skiaUtils';

function makeFreeShapeLake(gridPts: [number, number][]): SkPath {
  const pts = gridPts.map(([c, r]) => g(c, r));
  const path = mkPath();
  const n = pts.length;
  if (n < 3) return path.build();

  const mid = (i: number) => {
    const a = pts[i % n];
    const b = pts[(i + 1) % n];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  const start = mid(n - 1);
  path.moveTo(start.x, start.y);
  for (let i = 0; i < n; i++) {
    const curr = pts[i];
    const nextMid = mid(i);
    path.quadTo(curr.x, curr.y, nextMid.x, nextMid.y);
  }
  path.close();
  return path.build();
}

type TerrainGeo = {
  outerMeadow: SkPath;
  lawnStripes: SkPath;
  meadowLight: SkPath;
  meadowDark: SkPath;
  tuftsDark: SkPath;
  tuftsLight: SkPath;
  pebbles: SkPath;
  flowersA: SkPath;
  flowersB: SkPath;
  flowersC: SkPath;
  flowersD: SkPath;
  autumnLeavesA: SkPath;
  autumnLeavesB: SkPath;
  snowBanks: SkPath;
  lakeParkLawn: SkPath;
  lakeBeach: SkPath;
  lakeShallow: SkPath;
  lakeDeep: SkPath;
  lakeRipples: SkPath;
  lakeSteppingStones: SkPath;
};

let terrainCache: TerrainGeo | null = null;

function getTerrainGeo(): TerrainGeo {
  if (terrainCache) return terrainCache;

  const pad = 44;
  const outerMeadow = polyPath([
    g(-pad, -pad),
    g(CITY_GRID.columns + pad, -pad),
    g(CITY_GRID.columns + pad, CITY_GRID.rows + pad),
    g(-pad, CITY_GRID.rows + pad),
  ]);

  const lawnStripes = mkPath();
  for (let col = -4; col < CITY_GRID.columns + 8; col += 2) {
    addGridRect(lawnStripes, col, -4, 1, CITY_GRID.rows + 10);
  }

  const meadowLight = mkPath();
  const meadowDark = mkPath();
  for (let i = 0; i < 48; i++) {
    const c = -10 + rnd(i * 7.3) * (CITY_GRID.columns + 22);
    const r = -10 + rnd(i * 13.1) * (CITY_GRID.rows + 22);
    const p = g(c, r);
    const rx = 44 + rnd(i * 5.9) * 68;
    addOval(i % 2 === 0 ? meadowLight : meadowDark, p.x, p.y, rx, rx * 0.48);
  }

  // NE Botanical Cove Free-Shape Splash Lake (col 31.2..35.4, row 1.6..8.2 — well clear of NE Ave c28..30!)
  const lakeParkLawn = makeFreeShapeLake([
    [30.1, 0.5], [33.2, 0.1], [36.0, 1.0], [36.2, 4.8],
    [35.8, 8.8], [33.0, 9.5], [30.2, 8.8], [30.0, 4.8],
  ]);

  const beachPts: [number, number][] = [
    [31.5, 2.0], [33.4, 1.4], [35.1, 2.2], [35.5, 3.8],
    [34.8, 5.2], [35.3, 6.8], [33.9, 8.0], [32.0, 7.7],
    [31.0, 6.4], [31.6, 4.8], [30.9, 3.3],
  ];
  const shallowPts: [number, number][] = [
    [31.7, 2.2], [33.4, 1.7], [34.9, 2.4], [35.2, 3.8],
    [34.6, 5.2], [35.0, 6.6], [33.8, 7.7], [32.1, 7.4],
    [31.3, 6.2], [31.8, 4.8], [31.2, 3.4],
  ];
  const deepPts: [number, number][] = [
    [32.2, 2.7], [33.5, 2.4], [34.5, 3.0], [34.7, 4.2],
    [34.1, 5.4], [34.3, 6.4], [33.4, 7.0], [32.3, 6.8],
    [32.0, 5.5], [32.2, 4.0],
  ];

  const lakeBeach = makeFreeShapeLake(beachPts);
  const lakeShallow = makeFreeShapeLake(shallowPts);
  const lakeDeep = makeFreeShapeLake(deepPts);

  const lakeRipples = mkPath();
  [
    [33.2, 3.2, 24, 9],
    [33.8, 4.8, 18, 7],
    [33.0, 6.1, 22, 8],
  ].forEach(([c, r, rx, ry]) => {
    const p = g(c, r);
    addOval(lakeRipples, p.x, p.y, rx, ry);
  });

  // Stepping stones leading from NE Ave (c30) into the Splash Lake dock!
  const lakeSteppingStones = mkPath();
  [
    [30.2, 5.0],
    [30.6, 4.85],
    [31.0, 4.7],
  ].forEach(([c, r]) => {
    const p = g(c, r);
    addOval(lakeSteppingStones, p.x, p.y, 7.5, 4.0);
  });

  const tuftsDark = mkPath();
  const tuftsLight = mkPath();
  const pebbles = mkPath();
  const flowersA = mkPath();
  const flowersB = mkPath();
  const flowersC = mkPath();
  const flowersD = mkPath();
  const autumnLeavesA = mkPath();
  const autumnLeavesB = mkPath();
  const snowBanks = mkPath();

  // Abundant multi-color flowers surrounding the Splash Lake
  for (let i = 0; i < 68; i++) {
    const angle = (i / 68) * Math.PI * 2;
    const radiusC = 2.35 + rnd(i * 3.7) * 0.9;
    const radiusR = 3.15 + rnd(i * 7.1) * 1.15;
    const fc = 33.2 + Math.cos(angle) * radiusC;
    const fr = 4.7 + Math.sin(angle) * radiusR;
    if (fc < 31.6 && fr > 4.1 && fr < 5.4) continue; // Keep dock entrance clear
    if (fc < 30.3 || fc > 36.0 || fr < 0.4 || fr > 9.1) continue;
    const pt = g(fc, fr);
    const target = i % 4 === 0 ? flowersA : i % 4 === 1 ? flowersB : i % 4 === 2 ? flowersC : flowersD;
    target.addCircle(pt.x - 3, pt.y - 1, 2.6);
    target.addCircle(pt.x + 3.5, pt.y + 1.5, 2.2);
    target.addCircle(pt.x, pt.y - 3, 2.0);
  }

  for (let col = -2; col < CITY_GRID.columns + 5; col += 1) {
    for (let row = -3; row < CITY_GRID.rows + 4; row += 1) {
      if (figure8Clearance(col + 0.5, row + 0.5) > 0.5) continue;
      if (isBlocked(col, row, 0.5) || isNearRoad(col + 0.5, row + 0.5, 0.5)) continue;
      if (col >= 30 && col <= 36 && row >= 1 && row <= 8) continue;

      const s = (col + 30) * 53 + (row + 30) * 97;
      const r1 = rnd(s);
      const r2 = rnd(s + 17);
      const r3 = rnd(s + 31);
      const p = g(col + 0.2 + r2 * 0.6, row + 0.2 + r3 * 0.6);

      if (r1 < 0.38) {
        const target = r2 > 0.45 ? tuftsDark : tuftsLight;
        target.moveTo(p.x - 4, p.y - 4.5);
        target.lineTo(p.x - 1.2, p.y);
        target.lineTo(p.x + 0.4, p.y - 6.5);
        target.moveTo(p.x + 0.8, p.y);
        target.lineTo(p.x + 4.2, p.y - 4);
      }

      if (r1 >= 0.48 && r1 < 0.6) {
        const target = r2 < 0.25 ? flowersA : r2 < 0.5 ? flowersB : r2 < 0.75 ? flowersC : flowersD;
        target.addCircle(p.x - 3, p.y - 1, 1.9);
        target.addCircle(p.x + 2.5, p.y + 1.5, 1.6);
      }

      if (r1 >= 0.86 && r1 < 0.91) addOval(pebbles, p.x, p.y, 4.2, 2.2);

      if (r1 >= 0.35 && r1 < 0.52) {
        const target = r2 > 0.5 ? autumnLeavesA : autumnLeavesB;
        addOval(target, p.x - 3, p.y, 2.8, 1.4);
        addOval(target, p.x + 4, p.y + 2, 2.4, 1.2);
      }

      if (r1 >= 0.14 && r1 < 0.28) addOval(snowBanks, p.x, p.y, 13 + r2 * 10, 6 + r3 * 4);
    }
  }

  terrainCache = {
    outerMeadow,
    lawnStripes: lawnStripes.build(),
    meadowLight: meadowLight.build(),
    meadowDark: meadowDark.build(),
    tuftsDark: tuftsDark.build(),
    tuftsLight: tuftsLight.build(),
    pebbles: pebbles.build(),
    flowersA: flowersA.build(),
    flowersB: flowersB.build(),
    flowersC: flowersC.build(),
    flowersD: flowersD.build(),
    autumnLeavesA: autumnLeavesA.build(),
    autumnLeavesB: autumnLeavesB.build(),
    snowBanks: snowBanks.build(),
    lakeParkLawn,
    lakeBeach,
    lakeShallow,
    lakeDeep,
    lakeRipples: lakeRipples.build(),
    lakeSteppingStones: lakeSteppingStones.build(),
  };
  return terrainCache;
}

type Props = { season: CitySeason };

function CityTerrain({ season }: Props) {
  const palette = CITY_PALETTES[season];
  const geo = getTerrainGeo();

  return (
    <Group>
      <Path path={geo.outerMeadow} color={palette.grass[0]} />
      <Path path={geo.lawnStripes} color={palette.grass[1]} opacity={0.4} />
      <Path path={geo.meadowLight} color={palette.grass[2]} opacity={0.42} />
      <Path path={geo.meadowDark} color={palette.grassDark} opacity={0.28} />

      {/* Centerpiece Free-Shape Splash Lake & Flower Garden (NE Botanical Cove) */}
      <Path path={geo.lakeParkLawn} color={palette.grass[2]} opacity={0.68} />
      <Path path={geo.lakeBeach} color={season === 'winter' ? '#DCE6EA' : '#E2D2B3'} />
      <Path path={geo.lakeShallow} color={palette.water} />
      <Path path={geo.lakeDeep} color={palette.waterDeep} opacity={0.8} />
      <Path path={geo.lakeRipples} color="#FFFFFF" opacity={0.34} />
      <Path path={geo.lakeSteppingStones} color={palette.pathStone} />
      <Path path={geo.lakeSteppingStones} color={shade(palette.pathStone, 0.72)} style="stroke" strokeWidth={1} />

      <Path
        path={geo.tuftsDark}
        color={shade(palette.grassDark, 0.82)}
        style="stroke"
        strokeWidth={1.35}
        strokeCap="round"
        opacity={season === 'winter' ? 0.3 : 0.72}
      />
      <Path
        path={geo.tuftsLight}
        color={shade(palette.grass[2], 1.08)}
        style="stroke"
        strokeWidth={1.25}
        strokeCap="round"
        opacity={season === 'winter' ? 0.25 : 0.65}
      />
      <Path path={geo.pebbles} color={palette.rock} opacity={0.7} />

      {season !== 'winter' && (
        <>
          <Path path={geo.flowersA} color={palette.flowers[0]} />
          <Path path={geo.flowersB} color={palette.flowers[1]} />
          <Path path={geo.flowersC} color={palette.flowers[2]} opacity={0.92} />
          <Path path={geo.flowersD} color={palette.flowers[3]} />
        </>
      )}
      {season === 'autumn' && (
        <>
          <Path path={geo.autumnLeavesA} color={palette.leaf} opacity={0.8} />
          <Path path={geo.autumnLeavesB} color={palette.leafLight} opacity={0.82} />
        </>
      )}
      {season === 'winter' && <Path path={geo.snowBanks} color="#FFFFFF" opacity={0.62} />}
    </Group>
  );
}

export default memo(CityTerrain);
