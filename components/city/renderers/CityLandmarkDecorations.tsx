import React, { memo, useMemo } from 'react';
import { Circle, Group, Line, Oval, Path, Rect, vec } from '@shopify/react-native-skia';

import { CITY_INK, CITY_PALETTES } from '../CityConfig';
import type {
  CityDepthItem,
  CityLampAnchor,
  CitySeason,
  CityTimeOfDay,
} from '../CityTypes';
import { addOval, boxFaces, g, mkPath, polyPath, rnd } from '../rendering/skiaUtils';

/* --------------------------------------------------------------------------
   Rich Street Light & Lantern Network (casts visible light cones & pools!)
   -------------------------------------------------------------------------- */
export const CITY_STREET_LAMPS: CityLampAnchor[] = [
  // Aloha Square plaza lamps
  { id: 'lamp-sq-nw', col: 12.6, row: 9.8, height: 38, radius: 74 },
  { id: 'lamp-sq-ne', col: 18.4, row: 9.8, height: 38, radius: 74 },
  { id: 'lamp-sq-sw', col: 12.6, row: 14.3, height: 38, radius: 74 },
  { id: 'lamp-sq-se', col: 18.4, row: 14.3, height: 38, radius: 74 },
  // Waist & Upper Loop street lights
  { id: 'lamp-ew-1', col: 4.2, row: 7.7, height: 36, radius: 66 },
  { id: 'lamp-ew-2', col: 10.2, row: 9.7, height: 36, radius: 66 },
  { id: 'lamp-ew-3', col: 22.4, row: 9.7, height: 36, radius: 66 },
  { id: 'lamp-ew-4', col: 27.6, row: 7.7, height: 36, radius: 66 },
  // North-South Avenue street lights
  { id: 'lamp-ns-1', col: 14.6, row: 4.5, height: 36, radius: 66 },
  { id: 'lamp-ns-2', col: 17.4, row: 6.5, height: 36, radius: 66 },
  { id: 'lamp-ns-3', col: 14.6, row: 16.5, height: 36, radius: 66 },
  // Market, Splash Lake Dock, Community Garden, University, Music & Estate lamps
  { id: 'lamp-market', col: 20.5, row: 12.3, height: 36, radius: 68 },
  { id: 'lamp-lake-dock', col: 31.3, row: 4.3, height: 32, radius: 70 },
  { id: 'lamp-lake-south', col: 30.8, row: 8.0, height: 34, radius: 66 },
  { id: 'lamp-garden-1', col: 7.3, row: 16.2, height: 32, radius: 62 },
  { id: 'lamp-garden-2', col: 3.6, row: 18.6, height: 32, radius: 62 },
  { id: 'lamp-music', col: 24.4, row: 15.6, height: 36, radius: 64 },
  { id: 'lamp-estate-w', col: 12.4, row: 18.0, height: 36, radius: 66 },
  { id: 'lamp-estate-e', col: 19.6, row: 18.0, height: 36, radius: 66 },
  { id: 'lamp-uni-w', col: 25.4, row: 23.7, height: 36, radius: 68 },
  { id: 'lamp-uni-e', col: 29.5, row: 23.7, height: 36, radius: 68 },
];

type BenchSpec = { id: string; col: number; row: number };
const CITY_BENCHES: BenchSpec[] = [
  { id: 'bn-sq-1', col: 14.2, row: 10.7 },
  { id: 'bn-sq-2', col: 16.8, row: 13.3 },
  { id: 'bn-gd-1', col: 4.5, row: 17.4 },
  { id: 'bn-gd-2', col: 6.4, row: 19.1 },
  { id: 'bn-lk-1', col: 30.8, row: 6.6 },
  { id: 'bn-lk-2', col: 34.8, row: 7.8 },
  { id: 'bn-re-1', col: 14.4, row: 18.3 },
  { id: 'bn-re-2', col: 17.6, row: 18.3 },
  { id: 'bn-uni-1', col: 27.4, row: 23.6 },
];

type BoulderSpec = { id: string; col: number; row: number; scale: number };
const BIG_BOULDERS: BoulderSpec[] = [
  { id: 'bld-1', col: 3.4, row: 16.4, scale: 1.28 },
  { id: 'bld-2', col: 7.2, row: 19.2, scale: 1.15 },
  { id: 'bld-3', col: 35.1, row: 2.6, scale: 1.35 },
  { id: 'bld-4', col: 34.4, row: 7.8, scale: 1.24 },
  { id: 'bld-5', col: 31.0, row: 2.6, scale: 1.2 },
  { id: 'bld-6', col: 1.8, row: 24.4, scale: 1.32 },
];

const CityFlatLandmarkDecorations = memo(function CityFlatLandmarkDecorations({
  season,
  timeOfDay,
}: {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const palette = CITY_PALETTES[season];
  const lit = timeOfDay !== 'day';
  const isNight = timeOfDay === 'night';

  const geo = useMemo(() => {
    const sqCenter = g(15.5, 12.0);
    const pondCenter = g(6.0, 17.6);

    // 6 graceful arching water jets for the upgraded Aloha Square Fountain
    const waterJets = mkPath();
    const cx = sqCenter.x;
    const cyTop = sqCenter.y - 42;
    const cyMid = sqCenter.y - 24;
    // Upper crown jets -> middle tier
    waterJets.moveTo(cx, cyTop);
    waterJets.quadTo(cx - 12, cyTop - 12, cx - 18, sqCenter.y - 17);
    waterJets.moveTo(cx, cyTop);
    waterJets.quadTo(cx + 12, cyTop - 12, cx + 18, sqCenter.y - 17);
    // Middle tier jets -> outer wide basin
    waterJets.moveTo(cx - 16, cyMid);
    waterJets.quadTo(cx - 28, cyMid - 10, cx - 35, sqCenter.y - 3);
    waterJets.moveTo(cx + 16, cyMid);
    waterJets.quadTo(cx + 28, cyMid - 10, cx + 35, sqCenter.y - 3);
    waterJets.moveTo(cx - 8, cyMid + 3);
    waterJets.quadTo(cx - 16, cyMid - 4, cx - 22, sqCenter.y + 8);
    waterJets.moveTo(cx + 8, cyMid + 3);
    waterJets.quadTo(cx + 16, cyMid - 4, cx + 22, sqCenter.y + 8);

    // Wooden Dock jutting into the NE Free-Shape Splash Lake (col 31.1..32.8, row 4.4..5.1)
    const dockDeck = polyPath([g(31.1, 4.38), g(32.85, 4.38), g(32.85, 5.08), g(31.1, 5.08)]);
    const dockSideL = polyPath([
      g(31.1, 5.08),
      g(32.85, 5.08),
      { x: g(32.85, 5.08).x, y: g(32.85, 5.08).y + 7 },
      { x: g(31.1, 5.08).x, y: g(31.1, 5.08).y + 7 },
    ]);
    const dockSideR = polyPath([
      g(32.85, 4.38),
      g(32.85, 5.08),
      { x: g(32.85, 5.08).x, y: g(32.85, 5.08).y + 7 },
      { x: g(32.85, 4.38).x, y: g(32.85, 4.38).y + 7 },
    ]);
    const dockPlanks = mkPath();
    for (let dc = 31.32; dc <= 32.7; dc += 0.22) {
      const a = g(dc, 4.38);
      const b = g(dc, 5.08);
      dockPlanks.moveTo(a.x, a.y);
      dockPlanks.lineTo(b.x, b.y);
    }
    const dockPosts = [
      g(31.2, 4.42),
      g(32.0, 4.42),
      g(32.78, 4.42),
      g(31.2, 5.04),
      g(32.0, 5.04),
      g(32.78, 5.04),
    ];

    // Cute miniature wooden rowboat moored alongside the dock!
    const boatC = g(32.95, 5.6);
    const boatHull = polyPath([
      { x: boatC.x - 16, y: boatC.y - 2 },
      { x: boatC.x - 6, y: boatC.y - 7 },
      { x: boatC.x + 12, y: boatC.y - 4 },
      { x: boatC.x + 16, y: boatC.y + 2 },
      { x: boatC.x + 5, y: boatC.y + 7 },
      { x: boatC.x - 12, y: boatC.y + 4 },
    ]);
    const boatInner = polyPath([
      { x: boatC.x - 11, y: boatC.y - 1 },
      { x: boatC.x - 4, y: boatC.y - 4.5 },
      { x: boatC.x + 9, y: boatC.y - 2.5 },
      { x: boatC.x + 11, y: boatC.y + 1 },
      { x: boatC.x + 3, y: boatC.y + 4.5 },
      { x: boatC.x - 8, y: boatC.y + 2.5 },
    ]);

    // Lake lily pads & lotus blossoms
    const lakeLilies = mkPath();
    const lakeLotus = [g(34.0, 3.0), g(34.5, 3.7), g(33.9, 6.6), g(32.3, 6.7)];
    lakeLotus.forEach((p) => addOval(lakeLilies, p.x, p.y, 7, 3.6));

    // Lake fireflies at dusk/night
    const lakeFireflies: { x: number; y: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const pt = g(33.2 + Math.cos(a) * (2.1 + rnd(i * 3.3) * 0.8), 4.7 + Math.sin(a) * (2.7 + rnd(i * 6.7) * 0.8));
      lakeFireflies.push({ x: pt.x, y: pt.y - 10 - rnd(i * 2.1) * 14 });
    }

    // Community Garden beds, pond stones, bridge & flowers
    const bed1 = boxFaces(3.4, 16.4, 1.3, 0.9, 5, 0);
    const bed2 = boxFaces(3.4, 18.5, 1.4, 0.9, 5, 0);
    const pondRocks: { x: number; y: number; rx: number; ry: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pondRocks.push({
        x: pondCenter.x + Math.cos(a) * 46,
        y: pondCenter.y + Math.sin(a) * 22,
        rx: 5 + (i % 3) * 1.8,
        ry: 3 + (i % 2) * 1.2,
      });
    }
    const gardenFlowers: { x: number; y: number; colorIdx: number }[] = [];
    for (let i = 0; i < 34; i++) {
      const fc = 3.25 + rnd(i * 5.1) * 4.4;
      const fr = 16.25 + rnd(i * 9.3) * 3.4;
      if (fc > 4.7 && fc < 7.3 && fr > 16.6 && fr < 18.6) continue;
      const pt = g(fc, fr);
      gardenFlowers.push({ x: pt.x, y: pt.y, colorIdx: i % 4 });
    }
    const gardenFireflies: { x: number; y: number }[] = [];
    for (let i = 0; i < 10; i++) {
      const pt = g(3.4 + rnd(i * 8.3) * 4.1, 16.4 + rnd(i * 12.7) * 3.1);
      gardenFireflies.push({ x: pt.x, y: pt.y - 10 - rnd(i * 3.1) * 14 });
    }

    const bridge = polyPath([g(5.15, 17.2), g(5.85, 17.2), g(5.85, 18.0), g(5.15, 18.0)]);
    const bridgeRailA = [g(5.15, 17.2), g(5.85, 17.2)];
    const bridgeRailB = [g(5.15, 18.0), g(5.85, 18.0)];
    const lilyPads = mkPath();
    const lotusPts = [g(6.35, 17.4), g(6.6, 17.75), g(5.95, 17.9)];
    lotusPts.forEach((p) => addOval(lilyPads, p.x, p.y, 6.5, 3.4));

    const matA = polyPath([g(23.1, 6.4), g(24.0, 6.4), g(24.0, 7.1), g(23.1, 7.1)]);
    const matB = polyPath([g(24.3, 6.4), g(25.2, 6.4), g(25.2, 7.1), g(24.3, 7.1)]);
    const stageTop = polyPath([g(25.5, 18.9), g(28.3, 18.9), g(28.3, 19.7), g(25.5, 19.7)]);
    const stageFront = polyPath([
      g(25.5, 19.7),
      g(28.3, 19.7),
      { x: g(28.3, 19.7).x, y: g(28.3, 19.7).y + 6 },
      { x: g(25.5, 19.7).x, y: g(25.5, 19.7).y + 6 },
    ]);

    const planters = [g(13.8, 10.8), g(17.2, 10.8), g(13.8, 13.2), g(17.2, 13.2)];

    return {
      sqCenter,
      waterJets: waterJets.build(),
      dockDeck,
      dockSideL,
      dockSideR,
      dockPlanks: dockPlanks.build(),
      dockPosts,
      boatC,
      boatHull,
      boatInner,
      lakeLilies: lakeLilies.build(),
      lakeLotus,
      lakeFireflies,
      pondCenter,
      pondRocks,
      bed1L: polyPath(bed1.left),
      bed1R: polyPath(bed1.right),
      bed1T: polyPath(bed1.top),
      bed2L: polyPath(bed2.left),
      bed2R: polyPath(bed2.right),
      bed2T: polyPath(bed2.top),
      gardenFlowers,
      gardenFireflies,
      bridge,
      bridgeRailA,
      bridgeRailB,
      lilyPads: lilyPads.build(),
      lotusPts,
      matA,
      matB,
      stageTop,
      stageFront,
      planters,
    };
  }, []);

  const waterCol = isNight ? '#3BD2F2' : palette.water;
  const waterDeepCol = isNight ? '#197D9E' : palette.waterDeep;

  return (
    <Group>
      {/* ====================================================================
          1. GRAND 4-LAYER SCULPTED ALOHA SQUARE FOUNTAIN
         ==================================================================== */}
      {/* Outer mosaic border & stepped plinth */}
      <Oval x={geo.sqCenter.x - 68} y={geo.sqCenter.y - 33} width={136} height={68} color="#241B14" opacity={0.22} />
      <Oval x={geo.sqCenter.x - 64} y={geo.sqCenter.y - 32} width={128} height={64} color="#C7B293" />
      <Oval x={geo.sqCenter.x - 64} y={geo.sqCenter.y - 32} width={128} height={64} color={CITY_INK} style="stroke" strokeWidth={1.35} />
      {/* Carved stone outer rim */}
      <Oval x={geo.sqCenter.x - 56} y={geo.sqCenter.y - 28} width={112} height={56} color="#EDE2CE" />
      <Oval x={geo.sqCenter.x - 50} y={geo.sqCenter.y - 25} width={100} height={50} color={waterDeepCol} />
      <Oval x={geo.sqCenter.x - 45} y={geo.sqCenter.y - 22.5} width={90} height={45} color={waterCol} />
      {/* Shimmering concentric water ripples */}
      <Oval x={geo.sqCenter.x - 37} y={geo.sqCenter.y - 17.5} width={74} height={35} color="#FFFFFF" style="stroke" strokeWidth={1.2} opacity={0.48} />
      <Oval x={geo.sqCenter.x - 27} y={geo.sqCenter.y - 12.5} width={54} height={25} color="#FFFFFF" style="stroke" strokeWidth={1.0} opacity={0.38} />
      {/* Tier 2 sculpted stone basin */}
      <Oval x={geo.sqCenter.x - 25} y={geo.sqCenter.y - 20} width={50} height={25} color="#DFD2BC" />
      <Oval x={geo.sqCenter.x - 25} y={geo.sqCenter.y - 20} width={50} height={25} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Oval x={geo.sqCenter.x - 20} y={geo.sqCenter.y - 18} width={40} height={19} color={waterCol} />
      {/* Tier 3 upper carved chalice */}
      <Rect x={geo.sqCenter.x - 4.5} y={geo.sqCenter.y - 37} width={9} height={24} color="#D8CCB5" />
      <Oval x={geo.sqCenter.x - 13} y={geo.sqCenter.y - 34} width={26} height={12.5} color="#EDE2CE" />
      <Oval x={geo.sqCenter.x - 13} y={geo.sqCenter.y - 34} width={26} height={12.5} color={CITY_INK} style="stroke" strokeWidth={1.0} />
      <Oval x={geo.sqCenter.x - 9.5} y={geo.sqCenter.y - 32.5} width={19} height={8.5} color={waterCol} />
      {/* Tier 4 golden sculptural crown finial */}
      <Rect x={geo.sqCenter.x - 2.5} y={geo.sqCenter.y - 44} width={5} height={12} color="#D9AE4E" />
      <Circle cx={geo.sqCenter.x} cy={geo.sqCenter.y - 44} r={5.2} color="#F5C95B" />
      {/* 6 Graceful arching water jets + splash rings */}
      <Path path={geo.waterJets} color="#E8FAFF" style="stroke" strokeWidth={2.0} strokeCap="round" opacity={0.88} />
      <Circle cx={geo.sqCenter.x} cy={geo.sqCenter.y - 48} r={5.5} color="#FFFFFF" opacity={0.92} />
      <Circle cx={geo.sqCenter.x - 35} cy={geo.sqCenter.y - 3} r={3.8} color="#FFFFFF" opacity={0.78} />
      <Circle cx={geo.sqCenter.x + 35} cy={geo.sqCenter.y - 3} r={3.8} color="#FFFFFF" opacity={0.78} />
      <Circle cx={geo.sqCenter.x - 22} cy={geo.sqCenter.y + 8} r={3.2} color="#FFFFFF" opacity={0.72} />
      <Circle cx={geo.sqCenter.x + 22} cy={geo.sqCenter.y + 8} r={3.2} color="#FFFFFF" opacity={0.72} />

      {/* Plaza corner flower planters */}
      {geo.planters.map((pt, i) => (
        <Group key={`pl-${i}`}>
          <Oval x={pt.x - 12} y={pt.y - 5.5} width={24} height={12} color="#B89B7A" />
          <Oval x={pt.x - 9.5} y={pt.y - 6.5} width={19} height={9.5} color={palette.leaf} />
          <Circle cx={pt.x - 3.5} cy={pt.y - 4.5} r={2.6} color={palette.flowers[i % 4]} />
          <Circle cx={pt.x + 3.5} cy={pt.y - 2.5} r={2.4} color={palette.flowers[(i + 1) % 4]} />
        </Group>
      ))}

      {/* ====================================================================
          2. FREE-SHAPE SPLASH LAKE WOODEN DOCK, MOORED ROWBOAT & LOTUS PADS
         ==================================================================== */}
      {/* Lily pads & pink lotus blossoms on the splash lake */}
      <Path path={geo.lakeLilies} color={palette.leaf} />
      {geo.lakeLotus.map((lp, i) => (
        <Circle key={`llot-${i}`} cx={lp.x} cy={lp.y - 1} r={2.8} color={i % 2 === 0 ? '#FF82A6' : '#FFF8FA'} />
      ))}

      {/* Moored miniature wooden rowboat with gentle water ripple */}
      <Oval x={geo.boatC.x - 19} y={geo.boatC.y - 8} width={38} height={17} color="#FFFFFF" style="stroke" strokeWidth={1.0} opacity={0.42} />
      <Path path={geo.boatHull} color="#9E623B" />
      <Path path={geo.boatInner} color="#C78A5E" />
      <Path path={geo.boatHull} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      <Line p1={vec(geo.boatC.x - 2, geo.boatC.y - 4)} p2={vec(geo.boatC.x + 2, geo.boatC.y + 4)} color="#6B4024" strokeWidth={2.2} />

      {/* Timber Dock pilings, planked deck & mooring bollards */}
      <Path path={geo.dockSideL} color="#6E4629" />
      <Path path={geo.dockSideR} color="#59361E" />
      <Path path={geo.dockDeck} color="#B57E52" />
      <Path path={geo.dockPlanks} color="#7A4F2E" style="stroke" strokeWidth={1.0} opacity={0.75} />
      <Path path={geo.dockDeck} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      {geo.dockPosts.map((pt, i) => (
        <Group key={`dp-${i}`}>
          <Rect x={pt.x - 2.2} y={pt.y - 8} width={4.4} height={11} color="#633D22" />
          <Circle cx={pt.x} cy={pt.y - 8} r={2.4} color="#8C5A34" />
        </Group>
      ))}

      {/* Lakeside fireflies at sunset & night */}
      {lit &&
        geo.lakeFireflies.map((ff, i) => (
          <Group key={`lff-${i}`}>
            <Circle cx={ff.x} cy={ff.y} r={6.5} color="#FFE87C" opacity={isNight ? 0.42 : 0.24} />
            <Circle cx={ff.x} cy={ff.y} r={2.0} color="#FFF9CC" />
          </Group>
        ))}

      {/* ====================================================================
          3. COMMUNITY GARDEN — Stone-Rimmed Koi Pond, Lotus, Bridge & Beds
         ==================================================================== */}
      <Oval x={geo.pondCenter.x - 48} y={geo.pondCenter.y - 24} width={96} height={48} color={waterDeepCol} />
      <Oval x={geo.pondCenter.x - 43} y={geo.pondCenter.y - 21} width={86} height={42} color={waterCol} />
      <Oval x={geo.pondCenter.x - 28} y={geo.pondCenter.y - 13} width={38} height={14} color="#FFFFFF" opacity={0.28} />
      {geo.pondRocks.map((rk, i) => (
        <Oval key={`prk-${i}`} x={rk.x - rk.rx} y={rk.y - rk.ry} width={rk.rx * 2} height={rk.ry * 2} color={i % 2 === 0 ? '#9AA2A5' : '#80888C'} />
      ))}
      <Path path={geo.lilyPads} color={palette.leaf} />
      {geo.lotusPts.map((lp, i) => (
        <Circle key={`lot-${i}`} cx={lp.x} cy={lp.y - 1} r={2.6} color={i % 2 === 0 ? '#FF85A6' : '#FFF7FA'} />
      ))}
      <Path path={geo.bridge} color={palette.pathPlank} />
      <Path path={geo.bridge} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      <Line p1={vec(geo.bridgeRailA[0].x, geo.bridgeRailA[0].y - 6)} p2={vec(geo.bridgeRailA[1].x, geo.bridgeRailA[1].y - 6)} color="#6B4326" strokeWidth={2.2} />
      <Line p1={vec(geo.bridgeRailB[0].x, geo.bridgeRailB[0].y - 6)} p2={vec(geo.bridgeRailB[1].x, geo.bridgeRailB[1].y - 6)} color="#6B4326" strokeWidth={2.2} />

      <Path path={geo.bed1L} color="#8C5B38" />
      <Path path={geo.bed1R} color="#6E4528" />
      <Path path={geo.bed1T} color="#594230" />
      <Path path={geo.bed2L} color="#8C5B38" />
      <Path path={geo.bed2R} color="#6E4528" />
      <Path path={geo.bed2T} color="#594230" />

      {season !== 'winter' &&
        geo.gardenFlowers.map((f, i) => (
          <Circle key={`gf-${i}`} cx={f.x} cy={f.y} r={3.2} color={palette.flowers[f.colorIdx]} />
        ))}

      {lit &&
        geo.gardenFireflies.map((ff, i) => (
          <Group key={`ff-${i}`}>
            <Circle cx={ff.x} cy={ff.y} r={6} color="#FFE87C" opacity={isNight ? 0.4 : 0.22} />
            <Circle cx={ff.x} cy={ff.y} r={2.0} color="#FFF8C4" />
          </Group>
        ))}

      {/* Gym Outdoor Mats & Music Stage */}
      <Path path={geo.matA} color="#E87A4A" opacity={0.88} />
      <Path path={geo.matB} color="#5BA3B8" opacity={0.88} />
      <Path path={geo.stageFront} color="#764F38" />
      <Path path={geo.stageTop} color="#A67452" />
      {lit && (
        <Oval x={g(26.9, 19.3).x - 28} y={g(26.9, 19.3).y - 12} width={56} height={24} color="#FFD88A" opacity={0.36} />
      )}
    </Group>
  );
});

const GardenGazebo = memo(function GardenGazebo({ lit }: { lit: boolean }) {
  const geo = useMemo(() => {
    const base = boxFaces(4.1, 16.2, 1.3, 1.3, 3, 0);
    const roofBase = boxFaces(4.0, 16.1, 1.5, 1.5, 1, 24);
    const mid = { x: (roofBase.At.x + roofBase.Ct.x) / 2, y: (roofBase.At.y + roofBase.Ct.y) / 2 };
    const tip = { x: mid.x, y: mid.y - 16 };
    const posts = [base.A, base.B, base.C, base.D];
    return {
      baseTop: polyPath(base.top),
      roofL: polyPath([roofBase.Dt, roofBase.Ct, tip]),
      roofR: polyPath([roofBase.Ct, roofBase.Bt, tip]),
      posts,
      tip,
      lantern: { x: mid.x, y: mid.y + 4 },
    };
  }, []);

  return (
    <Group>
      <Path path={geo.baseTop} color="#C7A682" />
      {geo.posts.map((pt, i) => (
        <Rect key={`gp-${i}`} x={pt.x - 1.5} y={pt.y - 24} width={3} height={24} color="#7A4F30" />
      ))}
      {lit && <Circle cx={geo.lantern.x} cy={geo.lantern.y} r={20} color="#FFE082" opacity={0.45} />}
      <Circle cx={geo.lantern.x} cy={geo.lantern.y} r={3.5} color={lit ? '#FFF6CC' : '#F2D59B'} />
      <Path path={geo.roofL} color="#4A7E94" />
      <Path path={geo.roofR} color="#366275" />
      <Path path={geo.roofL} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      <Path path={geo.roofR} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      <Circle cx={geo.tip.x} cy={geo.tip.y} r={2.8} color="#F5C95B" />
    </Group>
  );
});

const BigBoulderProp = memo(function BigBoulderProp({ spec }: { spec: BoulderSpec }) {
  const p = g(spec.col, spec.row);
  const s = spec.scale;
  const geo = useMemo(() => {
    const shadowSide = polyPath([
      { x: p.x - 15 * s, y: p.y + 2 * s },
      { x: p.x - 11 * s, y: p.y - 12 * s },
      { x: p.x + 2 * s, y: p.y - 16 * s },
      { x: p.x + 15 * s, y: p.y - 7 * s },
      { x: p.x + 13 * s, y: p.y + 4 * s },
      { x: p.x - 2 * s, y: p.y + 7.5 * s },
    ]);
    const midFacet = polyPath([
      { x: p.x - 15 * s, y: p.y + 2 * s },
      { x: p.x - 11 * s, y: p.y - 12 * s },
      { x: p.x + 4 * s, y: p.y - 4 * s },
      { x: p.x - 2 * s, y: p.y + 7.5 * s },
    ]);
    const sunlitCrown = polyPath([
      { x: p.x - 11 * s, y: p.y - 12 * s },
      { x: p.x + 2 * s, y: p.y - 16 * s },
      { x: p.x + 10 * s, y: p.y - 9 * s },
      { x: p.x + 4 * s, y: p.y - 4 * s },
      { x: p.x - 6 * s, y: p.y - 3 * s },
    ]);
    const subRock = polyPath([
      { x: p.x + 8 * s, y: p.y + 5 * s },
      { x: p.x + 11 * s, y: p.y - 3 * s },
      { x: p.x + 18 * s, y: p.y - 1 * s },
      { x: p.x + 19 * s, y: p.y + 5 * s },
      { x: p.x + 13 * s, y: p.y + 7.5 * s },
    ]);
    return { shadowSide, midFacet, sunlitCrown, subRock };
  }, [p.x, p.y, s]);

  return (
    <Group>
      <Oval x={p.x - 16 * s} y={p.y - 1 * s} width={38 * s} height={13 * s} color="#1D291A" opacity={0.24} />
      <Path path={geo.shadowSide} color="#6E787C" />
      <Path path={geo.midFacet} color="#8D979C" />
      <Path path={geo.sunlitCrown} color="#B5BFC4" />
      <Path path={geo.shadowSide} color={CITY_INK} style="stroke" strokeWidth={1.15} opacity={0.7} />
      <Path path={geo.subRock} color="#7F898E" />
      <Path path={geo.subRock} color={CITY_INK} style="stroke" strokeWidth={1.0} opacity={0.65} />
      <Circle cx={p.x - 8 * s} cy={p.y + 3 * s} r={3.2 * s} color="#4E8A3E" opacity={0.85} />
      <Circle cx={p.x - 4 * s} cy={p.y + 4.5 * s} r={2.4 * s} color="#6EB04E" opacity={0.85} />
    </Group>
  );
});

const BenchProp = memo(function BenchProp({ spec }: { spec: BenchSpec }) {
  const p = g(spec.col, spec.row);
  const seat = useMemo(
    () =>
      polyPath([
        { x: p.x - 12, y: p.y - 7 },
        { x: p.x + 12, y: p.y + 4 },
        { x: p.x + 12, y: p.y + 9 },
        { x: p.x - 12, y: p.y - 2 },
      ]),
    [p.x, p.y],
  );
  const back = useMemo(
    () =>
      polyPath([
        { x: p.x - 12, y: p.y - 13 },
        { x: p.x + 12, y: p.y - 2 },
        { x: p.x + 12, y: p.y + 2 },
        { x: p.x - 12, y: p.y - 9 },
      ]),
    [p.x, p.y],
  );

  return (
    <Group>
      <Oval x={p.x - 12} y={p.y + 1} width={24} height={9} color="#33261B" opacity={0.14} />
      <Rect x={p.x - 9} y={p.y - 1} width={2.5} height={9} color="#583E2C" />
      <Rect x={p.x + 6.5} y={p.y + 5} width={2.5} height={9} color="#583E2C" />
      <Path path={back} color="#845B3F" />
      <Path path={seat} color="#A67653" />
    </Group>
  );
});

/* Upgraded Victorian Street Lamp with Downward Warm Light Cone & Dual Glow Halos */
const LampProp = memo(function LampProp({
  lamp,
  lit,
}: {
  lamp: CityLampAnchor;
  lit: boolean;
}) {
  const p = g(lamp.col, lamp.row);
  const h = lamp.height ?? 36;
  const lightCone = useMemo(
    () =>
      polyPath([
        { x: p.x - 4, y: p.y - h - 2 },
        { x: p.x + 4, y: p.y - h - 2 },
        { x: p.x + 26, y: p.y + 5 },
        { x: p.x - 26, y: p.y + 5 },
      ]),
    [p.x, p.y, h],
  );

  return (
    <Group>
      {/* Downward atmospheric light beam onto pavement at sunset & night */}
      {lit && <Path path={lightCone} color="#FFE48F" opacity={0.18} />}

      <Oval x={p.x - 6} y={p.y - 2} width={12} height={5} color="#2E251F" opacity={0.22} />
      <Rect x={p.x - 3} y={p.y - 5} width={6} height={5} color="#342E2A" />
      <Rect x={p.x - 1.5} y={p.y - h} width={3} height={h} color="#453E38" />
      {/* Decorative Victorian cross-bar & lantern cap */}
      <Rect x={p.x - 5.5} y={p.y - h + 4} width={11} height={2} color="#342E2A" />
      <Rect x={p.x - 5.5} y={p.y - h - 9} width={11} height={2.8} color="#2E2824" />

      {/* Outer & inner glowing halos around lantern glass */}
      {lit && <Circle cx={p.x} cy={p.y - h - 4} r={34} color="#FFD86B" opacity={0.28} />}
      {lit && <Circle cx={p.x} cy={p.y - h - 4} r={16} color="#FFF0A6" opacity={0.55} />}
      <Circle cx={p.x} cy={p.y - h - 4} r={5.4} color={lit ? '#FFFCE0' : '#F3DC9C'} />
    </Group>
  );
});

const GymWorkoutRack = memo(function GymWorkoutRack() {
  const a = g(25.6, 6.5);
  const b = g(26.3, 6.5);
  return (
    <Group>
      <Rect x={a.x - 1.5} y={a.y - 22} width={3} height={22} color="#474E56" />
      <Rect x={b.x - 1.5} y={b.y - 22} width={3} height={22} color="#474E56" />
      <Line p1={vec(a.x, a.y - 21)} p2={vec(b.x, b.y - 21)} color="#E86A33" strokeWidth={2.8} />
    </Group>
  );
});

const MusicStageSpeakers = memo(function MusicStageSpeakers() {
  const l = g(25.7, 19.1);
  const r = g(28.0, 19.1);
  return (
    <Group>
      {[l, r].map((pt, i) => (
        <Group key={`spk-${i}`}>
          <Rect x={pt.x - 5} y={pt.y - 16} width={10} height={16} color="#342838" />
          <Circle cx={pt.x} cy={pt.y - 11} r={2.6} color="#685472" />
          <Circle cx={pt.x} cy={pt.y - 5} r={3.2} color="#685472" />
        </Group>
      ))}
    </Group>
  );
});

export function getLandmarkPropDepthItems(timeOfDay: CityTimeOfDay): CityDepthItem[] {
  const lit = timeOfDay !== 'day';

  const benches: CityDepthItem[] = CITY_BENCHES.map((b) => ({
    key: b.id,
    depth: b.col + b.row,
    node: <BenchProp spec={b} />,
  }));

  const lamps: CityDepthItem[] = CITY_STREET_LAMPS.map((l) => ({
    key: l.id,
    depth: l.col + l.row,
    node: <LampProp lamp={l} lit={lit} />,
  }));

  const boulders: CityDepthItem[] = BIG_BOULDERS.map((bld) => ({
    key: bld.id,
    depth: bld.col + bld.row,
    node: <BigBoulderProp spec={bld} />,
  }));

  const customProps: CityDepthItem[] = [
    { key: 'prop-garden-gazebo', depth: 4.1 + 1.3 + 16.2 + 1.3, node: <GardenGazebo lit={lit} /> },
    { key: 'prop-gym-rack', depth: 25.95 + 6.5, node: <GymWorkoutRack /> },
    { key: 'prop-music-speakers', depth: 26.85 + 19.1, node: <MusicStageSpeakers /> },
  ];

  return [...benches, ...lamps, ...boulders, ...customProps];
}

export default CityFlatLandmarkDecorations;
