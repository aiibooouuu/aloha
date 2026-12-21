import React, { memo } from 'react';
import { Group, Path } from '@shopify/react-native-skia';
import type { SkPath, SkPathBuilder } from '@shopify/react-native-skia';

import { CITY_PALETTES } from '../CityConfig';
import type { CitySeason } from '../CityTypes';
import {
  addGridRect,
  addPoly,
  g,
  mkPath,
  rnd,
  shade,
} from '../rendering/skiaUtils';

type PathsGeo = {
  courtyards: SkPath;
  cobbleA: SkPath;
  cobbleB: SkPath;
  gardenFootprint: SkPath;
  squareFootprint: SkPath;
  squareInnerRing: SkPath;
  squareAccentTiles: SkPath;
};

let pathsCache: PathsGeo | null = null;

function addCobbleZone(
  a: SkPathBuilder,
  b: SkPathBuilder,
  c0: number,
  r0: number,
  w: number,
  d: number,
  step = 0.85,
) {
  for (let c = c0; c < c0 + w - 0.15; c += step) {
    for (let r = r0; r < r0 + d - 0.15; r += step) {
      const pad = 0.07;
      const bw = Math.min(step, c0 + w - c) - pad * 2;
      const bd = Math.min(step, r0 + d - r) - pad * 2;
      if (bw <= 0.1 || bd <= 0.1) continue;
      const pts = [
        g(c + pad, r + pad),
        g(c + pad + bw, r + pad),
        g(c + pad + bw, r + pad + bd),
        g(c + pad, r + pad + bd),
      ];
      addPoly(rnd(c * 23.1 + r * 41.7) > 0.5 ? a : b, pts);
    }
  }
}

function getPathsGeo(): PathsGeo {
  if (pathsCache) return pathsCache;

  const courtyards = mkPath();
  const cobbleA = mkPath();
  const cobbleB = mkPath();

  // Clean courtyards tucked strictly inside the Figure-8 city blocks (ZERO road overlap!)
  const courtyardRects: [number, number, number, number][] = [
    [4.4, 3.6, 4.2, 4.0],    // Your Home front courtyard
    [9.2, 0.5, 5.4, 7.2],    // Governor's Palace & Clock Tower stone terrace
    [17.4, 2.4, 5.2, 5.2],   // Royal Hospital courtyard
    [22.6, 5.8, 4.8, 2.0],   // Aloha Gym forecourt
    [18.2, 12.3, 4.5, 3.4],  // Big Market cobbled bazaar
    [25.2, 15.5, 4.2, 3.8],  // Music Center stone forecourt
    [11.4, 18.2, 9.0, 4.4],  // Grand Residential Estate private stone courtyard!
    [25.2, 19.4, 4.5, 4.2],  // Aloha University paved quad
  ];
  courtyardRects.forEach(([c, r, w, d]) => {
    addGridRect(courtyards, c, r, w, d);
    addCobbleZone(cobbleA, cobbleB, c, r, w, d, 0.82);
  });

  const gardenFootprint = mkPath();
  addGridRect(gardenFootprint, 3, 16, 5, 4);
  addCobbleZone(cobbleA, cobbleB, 4.0, 17.4, 3.6, 0.8, 0.6);

  const squareFootprint = mkPath();
  addGridRect(squareFootprint, 13, 10, 5, 4);
  const squareInnerRing = mkPath();
  addGridRect(squareInnerRing, 13.35, 10.35, 4.3, 3.3);
  const squareAccentTiles = mkPath();
  addGridRect(squareAccentTiles, 15.1, 10.2, 0.8, 3.6);
  addGridRect(squareAccentTiles, 13.2, 11.6, 4.6, 0.8);

  pathsCache = {
    courtyards: courtyards.build(),
    cobbleA: cobbleA.build(),
    cobbleB: cobbleB.build(),
    gardenFootprint: gardenFootprint.build(),
    squareFootprint: squareFootprint.build(),
    squareInnerRing: squareInnerRing.build(),
    squareAccentTiles: squareAccentTiles.build(),
  };
  return pathsCache;
}

type Props = { season: CitySeason };

function CityPaths({ season }: Props) {
  const palette = CITY_PALETTES[season];
  const geo = getPathsGeo();

  const parkBase =
    season === 'winter'
      ? '#C7D6D8'
      : season === 'autumn'
        ? '#B8AF6E'
        : season === 'monsoon'
          ? '#5E9650'
          : '#78BF4E';

  return (
    <Group>
      <Path path={geo.courtyards} color={shade(palette.pathStone, 0.78)} />
      <Path path={geo.gardenFootprint} color={parkBase} />

      <Path path={geo.cobbleA} color={palette.pathStone} />
      <Path path={geo.cobbleB} color={shade(palette.pathStone, 0.91)} />

      <Path path={geo.squareFootprint} color={palette.sidewalk} />
      <Path path={geo.squareInnerRing} color={palette.pathBrick} opacity={0.55} />
      <Path path={geo.squareAccentTiles} color={shade(palette.sidewalk, 1.07)} opacity={0.92} />
    </Group>
  );
}

export default memo(CityPaths);
