import React, { memo } from 'react';
import { DashPathEffect, Group, Path } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import { CITY_PALETTES } from '../CityConfig';
import type { CitySeason } from '../CityTypes';
import {
  addGridRect,
  addLine,
  addOval,
  addPoly,
  g,
  getRoadCells,
  lerp,
  mkPath,
  shade,
} from '../rendering/skiaUtils';

// Clean centerlines aligned strictly with the Figure-8 road segments & broken at intersections
const CENTERLINES: [number, number, number, number][] = [
  // Central Waist & Spines
  [16, 2.2, 16, 9.6],
  [16, 14.3, 16, 15.8],
  [10.2, 11, 12.7, 11],
  [18.3, 11, 22.8, 11],

  // Upper Figure-8 Lobe
  [4.2, -1, 14.8, -1],
  [17.2, 1, 27.8, 1],
  [3, 0.2, 3, 7.8],
  [4.2, 9, 7.8, 9],
  [29, 2.2, 29, 7.8],
  [25.2, 9, 27.8, 9],

  // Lower Figure-8 Lobe
  [9, 12.2, 9, 15.8],
  [9, 18.2, 9, 20.8],
  [24, 12.2, 24, 12.8],
  [24, 15.2, 24, 22.8],
  [10.2, 17, 14.8, 17],
  [17.2, 17, 22.8, 17],
  [2.4, 22, 7.8, 22],
  [10.2, 24, 22.8, 24],
  [25.2, 25, 29.8, 25],
  [31, 15.2, 31, 23.8],
  [25.2, 14, 29.8, 14],
];

const CROSSWALKS: { col: number; row: number; orientation: 'ew' | 'ns' }[] = [
  // Aloha Square 4 gateways
  { col: 12.3, row: 10.15, orientation: 'ew' },
  { col: 18.15, row: 10.15, orientation: 'ew' },
  { col: 15.15, row: 9.3, orientation: 'ns' },
  { col: 15.15, row: 14.15, orientation: 'ns' },
  // Residential Promenade crosswalks
  { col: 10.15, row: 16.15, orientation: 'ew' },
  { col: 14.3, row: 16.15, orientation: 'ew' },
  { col: 17.15, row: 16.15, orientation: 'ew' },
  { col: 22.3, row: 16.15, orientation: 'ew' },
  // Waist & Upper/Lower Loop crossings
  { col: 8.15, row: 12.15, orientation: 'ns' },
  { col: 23.15, row: 12.15, orientation: 'ns' },
  { col: 15.15, row: 2.15, orientation: 'ns' },
  { col: 25.15, row: 13.15, orientation: 'ew' },
  { col: 25.15, row: 24.15, orientation: 'ew' },
];

type RoadGeo = {
  pavementShadow: SkPath;
  sidewalkFill: SkPath;
  sidewalkOuterEdge: SkPath;
  sidewalkSeams: SkPath;
  asphaltFill: SkPath;
  laneTracks: SkPath;
  gutterShadow: SkPath;
  curbBevel: SkPath;
  curbHighlight: SkPath;
  centerlines: SkPath;
  stopBars: SkPath;
  crosswalks: SkPath;
  manholes: SkPath;
};

let roadCache: RoadGeo | null = null;

function getRoadGeo(): RoadGeo {
  if (roadCache) return roadCache;

  const allCells = getRoadCells();
  const has = (c: number, r: number) => allCells.has(`${c},${r}`);

  const pavementShadow = mkPath();
  const sidewalkFill = mkPath();
  const sidewalkOuterEdge = mkPath();
  const sidewalkSeams = mkPath();
  const asphaltFill = mkPath();
  const laneTracks = mkPath();
  const gutterShadow = mkPath();
  const curbBevel = mkPath();
  const curbHighlight = mkPath();

  const sw = 0.36; // Crisp side pavements that hug blocks without ever overlapping footprints

  allCells.forEach((key) => {
    const [c, r] = key.split(',').map(Number);
    const T = g(c, r);
    const R = g(c + 1, r);
    const B = g(c + 1, r + 1);
    const L = g(c, r + 1);

    addGridRect(pavementShadow, c - sw - 0.05, r - sw - 0.05, 1 + (sw + 0.05) * 2, 1 + (sw + 0.05) * 2);
    addGridRect(sidewalkFill, c - sw, r - sw, 1 + sw * 2, 1 + sw * 2);
    addPoly(asphaltFill, [T, R, B, L]);

    const midL = lerp(T, L, 0.5);
    const midR = lerp(R, B, 0.5);
    const midT = lerp(T, R, 0.5);
    const midB = lerp(L, B, 0.5);
    if (has(c + 1, r) && has(c - 1, r)) {
      addLine(laneTracks, midL, midR);
    } else if (has(c, r + 1) && has(c, r - 1)) {
      addLine(laneTracks, midT, midB);
    }

    if (!has(c, r - 1)) {
      addLine(curbBevel, T, R);
      addLine(curbHighlight, { x: T.x, y: T.y - 1.3 }, { x: R.x, y: R.y - 1.3 });
      addLine(gutterShadow, lerp(T, L, 0.14), lerp(R, B, 0.14));
      addLine(sidewalkSeams, g(c, r - sw), T);
      addLine(sidewalkSeams, g(c + 0.5, r - sw), lerp(T, R, 0.5));
      addLine(sidewalkOuterEdge, g(c, r - sw), g(c + 1, r - sw));
    }
    if (!has(c + 1, r)) {
      addLine(curbBevel, R, B);
      addLine(curbHighlight, { x: R.x, y: R.y - 1.3 }, { x: B.x, y: B.y - 1.3 });
      addLine(gutterShadow, lerp(R, T, 0.14), lerp(B, L, 0.14));
      addLine(sidewalkSeams, R, g(c + 1 + sw, r));
      addLine(sidewalkSeams, lerp(R, B, 0.5), g(c + 1 + sw, r + 0.5));
      addLine(sidewalkOuterEdge, g(c + 1 + sw, r), g(c + 1 + sw, r + 1));
    }
    if (!has(c, r + 1)) {
      addLine(curbBevel, B, L);
      addLine(curbHighlight, { x: B.x, y: B.y - 1.3 }, { x: L.x, y: L.y - 1.3 });
      addLine(gutterShadow, lerp(B, R, 0.14), lerp(L, T, 0.14));
      addLine(sidewalkSeams, L, g(c, r + 1 + sw));
      addLine(sidewalkSeams, lerp(L, B, 0.5), g(c + 0.5, r + 1 + sw));
      addLine(sidewalkOuterEdge, g(c, r + 1 + sw), g(c + 1, r + 1 + sw));
    }
    if (!has(c - 1, r)) {
      addLine(curbBevel, L, T);
      addLine(curbHighlight, { x: L.x, y: L.y - 1.3 }, { x: T.x, y: T.y - 1.3 });
      addLine(gutterShadow, lerp(L, B, 0.14), lerp(T, R, 0.14));
      addLine(sidewalkSeams, g(c - sw, r), T);
      addLine(sidewalkSeams, g(c - sw, r + 0.5), lerp(T, L, 0.5));
      addLine(sidewalkOuterEdge, g(c - sw, r), g(c - sw, r + 1));
    }
  });

  const centerlines = mkPath();
  CENTERLINES.forEach(([ca, ra, cb, rb]) => addLine(centerlines, g(ca, ra), g(cb, rb)));

  const crosswalks = mkPath();
  const stopBars = mkPath();
  CROSSWALKS.forEach(({ col, row, orientation }) => {
    for (let i = 0; i < 4; i++) {
      if (orientation === 'ew') {
        addGridRect(crosswalks, col, row + i * 0.44, 0.52, 0.24);
      } else {
        addGridRect(crosswalks, col + i * 0.44, row, 0.24, 0.52);
      }
    }
    if (orientation === 'ew') {
      addLine(stopBars, g(col - 0.16, row), g(col - 0.16, row + 1.65));
    } else {
      addLine(stopBars, g(col, row - 0.16), g(col + 1.65, row - 0.16));
    }
  });

  const manholes = mkPath();
  [
    [9.0, 11.0],
    [24.0, 11.0],
    [16.0, 1.0],
    [16.0, 17.0],
    [24.0, 17.0],
    [9.0, 17.0],
  ].forEach(([c, r]) => {
    const p = g(c, r);
    addOval(manholes, p.x, p.y, 5.2, 2.6);
  });

  roadCache = {
    pavementShadow: pavementShadow.build(),
    sidewalkFill: sidewalkFill.build(),
    sidewalkOuterEdge: sidewalkOuterEdge.build(),
    sidewalkSeams: sidewalkSeams.build(),
    asphaltFill: asphaltFill.build(),
    laneTracks: laneTracks.build(),
    gutterShadow: gutterShadow.build(),
    curbBevel: curbBevel.build(),
    curbHighlight: curbHighlight.build(),
    centerlines: centerlines.build(),
    stopBars: stopBars.build(),
    crosswalks: crosswalks.build(),
    manholes: manholes.build(),
  };
  return roadCache;
}

type Props = { season: CitySeason };

function CityRoads({ season }: Props) {
  const palette = CITY_PALETTES[season];
  const geo = getRoadGeo();

  const asphalt = palette.road;
  const asphaltDark = palette.roadDark;
  const laneTrackCol = shade(asphalt, 1.09);

  return (
    <Group>
      <Path path={geo.pavementShadow} color="#283820" opacity={0.18} />
      <Path path={geo.sidewalkFill} color={palette.sidewalk} />
      <Path path={geo.sidewalkSeams} color={palette.curb} style="stroke" strokeWidth={0.95} opacity={0.62} />
      <Path path={geo.sidewalkOuterEdge} color={shade(palette.curb, 0.78)} style="stroke" strokeWidth={1.25} opacity={0.65} />

      <Path path={geo.asphaltFill} color={asphalt} />
      <Path path={geo.laneTracks} color={laneTrackCol} style="stroke" strokeWidth={10} opacity={0.28} />
      <Path path={geo.gutterShadow} color={asphaltDark} style="stroke" strokeWidth={3.2} opacity={0.72} />

      <Path path={geo.manholes} color={shade(asphaltDark, 0.85)} />
      <Path path={geo.manholes} color={shade(asphalt, 1.25)} style="stroke" strokeWidth={0.9} opacity={0.55} />

      <Path path={geo.curbBevel} color={shade(palette.curb, 0.72)} style="stroke" strokeWidth={4.0} strokeJoin="round" />
      <Path path={geo.curbBevel} color={palette.curb} style="stroke" strokeWidth={2.6} strokeJoin="round" />
      <Path path={geo.curbHighlight} color="#FFFDF7" style="stroke" strokeWidth={1.0} opacity={0.68} />

      <Path path={geo.stopBars} color={palette.roadLine} style="stroke" strokeWidth={1.8} opacity={0.65} />
      <Path path={geo.crosswalks} color={palette.roadLine} opacity={0.92} />
      <Path
        path={geo.centerlines}
        color={palette.roadLine}
        style="stroke"
        strokeWidth={2.0}
        strokeCap="round"
        opacity={0.9}
      >
        <DashPathEffect intervals={[9, 10]} />
      </Path>

      {season === 'monsoon' && (
        <Path path={geo.gutterShadow} color={palette.water} style="stroke" strokeWidth={2.2} opacity={0.35} />
      )}
      {season === 'winter' && (
        <Path path={geo.curbHighlight} color="#FFFFFF" style="stroke" strokeWidth={2.2} opacity={0.75} />
      )}
    </Group>
  );
}

export default memo(CityRoads);
