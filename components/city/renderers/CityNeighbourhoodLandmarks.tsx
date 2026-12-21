import React, { memo, useMemo } from 'react';
import { Circle, Group, Line, Oval, Path, Rect, vec } from '@shopify/react-native-skia';

import { CITY_INK, CITY_PALETTES, CITY_SHADOW_VECTORS, CITY_WINDOW_COLORS } from '../CityConfig';
import type { CityDepthItem, CitySeason, CityTimeOfDay } from '../CityTypes';
import {
  addPoly,
  addStructuredWindow,
  awningPaths,
  boxFaces,
  buildPitchedRoof,
  dynamicShadowPath,
  g,
  lerp,
  mkPath,
  polyPath,
  shade,
  wallQuad,
} from '../rendering/skiaUtils';

/* --------------------------------------------------------------------------
   1. ALOHA CAFÉ — Cosy corner café with serving counter, outdoor seating,
      striped umbrellas, potted plants & warm string lights (10.6, 6.2) 3.2x2.2
   -------------------------------------------------------------------------- */
const AlohaCafe = memo(function AlohaCafe({
  season,
  timeOfDay,
}: {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const geo = useMemo(() => {
    const patio = polyPath([g(10.1, 8.4), g(14.1, 8.4), g(14.1, 9.6), g(10.1, 9.6)]);
    const plinth = boxFaces(10.52, 6.12, 3.36, 2.36, 5, 0);
    const body = boxFaces(10.6, 6.2, 3.2, 2.2, 38, 5);
    const upper = boxFaces(10.75, 6.32, 2.9, 1.95, 10, 43);
    const awning = awningPaths(body.D, body.C, 0.08, 0.92, 24, 11, 4.5, 6, -1);

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    // Large street-facing café windows + serving counter opening
    addStructuredWindow(glass, mullions, trim, body.D, body.C, 0.1, 0.42, 7, 21);
    addStructuredWindow(glass, mullions, trim, body.D, body.C, 0.58, 0.9, 7, 21);
    addStructuredWindow(glass, mullions, trim, body.C, body.B, 0.18, 0.82, 8, 22);
    const counter = polyPath(wallQuad(body.D, body.C, 0.56, 0.92, 4, 8));

    // Three outdoor umbrella tables on the patio
    const tables = [g(10.8, 9.0), g(12.2, 9.0), g(13.5, 8.95)];

    return {
      patio,
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      bodyL: polyPath(body.left),
      bodyR: polyPath(body.right),
      bodyT: polyPath(body.top),
      upperL: polyPath(upper.left),
      upperR: polyPath(upper.right),
      upperT: polyPath(upper.top),
      awning,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      counter,
      door: polyPath(wallQuad(body.D, body.C, 0.44, 0.56, 0, 20)),
      tables,
      lampPt: lerp(body.D, body.C, 0.5),
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(10.6, 6.2, 3.2, 2.2, timeOfDay, 1.05), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;
  const lit = timeOfDay !== 'day';
  const palette = CITY_PALETTES[season];

  return (
    <Group>
      {/* Outdoor café terrace paving */}
      <Path path={geo.patio} color="#E6D8C0" />
      <Path path={geo.patio} color="#BDAE96" style="stroke" strokeWidth={1.1} />
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />

      {/* Café building */}
      <Path path={geo.plinthL} color="#9C9182" />
      <Path path={geo.plinthR} color="#82776A" />
      <Path path={geo.bodyL} color="#C9E3EC" />
      <Path path={geo.bodyR} color="#B0CED9" />
      <Path path={geo.bodyT} color="#E8D8C8" />
      <Path path={geo.bodyL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.bodyR} color={CITY_INK} style="stroke" strokeWidth={1.2} />

      {/* Terracotta rooftop parapet band */}
      <Path path={geo.upperL} color="#D8A286" />
      <Path path={geo.upperR} color="#BF8A70" />
      <Path path={geo.upperT} color={season === 'winter' ? '#F0F5F7' : '#EFE5D6'} />
      <Path path={geo.upperL} color={CITY_INK} style="stroke" strokeWidth={1.05} />
      <Path path={geo.upperR} color={CITY_INK} style="stroke" strokeWidth={1.05} />

      {/* Windows, serving counter & striped awning */}
      <Path path={geo.door} color="#6E4730" />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.9} />
      <Path path={geo.mullions} color={winP.frame} style="stroke" strokeWidth={0.95} />
      <Path path={geo.trim} color="#FFFBF4" />
      <Path path={geo.counter} color="#8C5D3C" />
      <Path path={geo.awning.A} color="#5BB0C9" />
      <Path path={geo.awning.B} color="#FFF8EE" />
      <Path path={geo.awning.A} color={CITY_INK} style="stroke" strokeWidth={0.7} opacity={0.5} />

      {/* Outdoor seating tables & striped umbrellas */}
      {geo.tables.map((t, i) => (
        <Group key={`ct-${i}`}>
          <Oval x={t.x - 9} y={t.y - 2} width={18} height={8} color="#2B211A" opacity={0.18} />
          <Rect x={t.x - 1} y={t.y - 11} width={2} height={11} color="#5C4432" />
          <Oval x={t.x - 7} y={t.y - 7} width={14} height={7} color="#C48E5E" />
          {/* Umbrella pole & canopy */}
          <Rect x={t.x - 0.8} y={t.y - 22} width={1.6} height={16} color="#4A3C32" />
          <Oval x={t.x - 13} y={t.y - 26} width={26} height={12} color={i % 2 === 0 ? '#E87A5A' : '#5BB0C9'} />
          <Oval x={t.x - 13} y={t.y - 26} width={26} height={12} color={CITY_INK} style="stroke" strokeWidth={0.85} />
        </Group>
      ))}

      {/* Corner potted café plants */}
      {[g(10.35, 8.6), g(13.9, 9.35)].map((p, i) => (
        <Group key={`cp-${i}`}>
          <Rect x={p.x - 3} y={p.y - 5} width={6} height={5} color="#B86B4B" />
          <Circle cx={p.x} cy={p.y - 7.5} r={4.5} color={palette.leaf} />
        </Group>
      ))}

      {/* Warm café glow at dusk/night */}
      {lit && (
        <Circle cx={geo.lampPt.x} cy={geo.lampPt.y - 18} r={22} color="#FFE08A" opacity={0.28} />
      )}
    </Group>
  );
});

/* --------------------------------------------------------------------------
   2. ALOHA LIBRARY — Calm community library with large windows, visible
      bookshelves inside, welcoming steps & reading garden (3.2, 12.7) 3.2x2.2
   -------------------------------------------------------------------------- */
const AlohaLibrary = memo(function AlohaLibrary({
  season,
  timeOfDay,
}: {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const geo = useMemo(() => {
    const garden = polyPath([g(3.1, 14.9), g(6.5, 14.9), g(6.5, 15.8), g(3.1, 15.8)]);
    const plinth = boxFaces(3.12, 12.62, 3.36, 2.36, 6, 0);
    const body = boxFaces(3.2, 12.7, 3.2, 2.2, 42, 6);
    const roof = buildPitchedRoof(3.2, 12.7, 3.2, 2.2, 48, 20, 0.14, 0.34);

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    // Wide reading-room windows
    addStructuredWindow(glass, mullions, trim, body.D, body.C, 0.08, 0.36, 8, 32);
    addStructuredWindow(glass, mullions, trim, body.D, body.C, 0.64, 0.92, 8, 32);
    addStructuredWindow(glass, mullions, trim, body.C, body.B, 0.14, 0.86, 8, 32);

    // Visible colourful bookshelf rows rendered inside the large glass panes!
    const shelfA = mkPath();
    const shelfB = mkPath();
    for (let fl = 0; fl < 3; fl++) {
      const z0 = 10 + fl * 7;
      addPoly(fl % 2 === 0 ? shelfA : shelfB, wallQuad(body.D, body.C, 0.11, 0.33, z0, z0 + 4.5));
      addPoly(fl % 2 === 0 ? shelfB : shelfA, wallQuad(body.D, body.C, 0.67, 0.89, z0, z0 + 4.5));
    }

    const benches = [g(3.9, 15.35), g(5.6, 15.35)];
    return {
      garden,
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      bodyL: polyPath(body.left),
      bodyR: polyPath(body.right),
      roof,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      shelfA: shelfA.build(),
      shelfB: shelfB.build(),
      door: polyPath(wallQuad(body.D, body.C, 0.42, 0.58, 0, 22)),
      benches,
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(3.2, 12.7, 3.2, 2.2, timeOfDay, 1.1), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? '#E6F2F5' : winP.lit;

  return (
    <Group>
      <Path path={geo.garden} color="#9AC97A" opacity={0.75} />
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />

      <Path path={geo.plinthL} color="#9C9284" />
      <Path path={geo.plinthR} color="#82786B" />
      <Path path={geo.bodyL} color="#EFE5D5" />
      <Path path={geo.bodyR} color="#DACCB8" />
      <Path path={geo.bodyL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.bodyR} color={CITY_INK} style="stroke" strokeWidth={1.2} />

      <Path path={geo.door} color="#4A6B8C" />
      <Path path={geo.glass} color={win} opacity={0.92} />
      {/* Visible interior bookshelves */}
      <Path path={geo.shelfA} color="#8C5438" opacity={timeOfDay === 'night' ? 0.55 : 0.8} />
      <Path path={geo.shelfB} color="#4A7A68" opacity={timeOfDay === 'night' ? 0.55 : 0.8} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.95} />
      <Path path={geo.mullions} color="#FFFBF4" style="stroke" strokeWidth={1.0} />
      <Path path={geo.trim} color="#FFFBF4" />

      {/* Calm blue pitched slate roof */}
      <Path path={geo.roof.backLeft} color="#34567A" />
      <Path path={geo.roof.backRight} color="#3B628A" />
      <Path path={geo.roof.frontLeft} color="#4B79A8" />
      <Path path={geo.roof.frontRight} color="#3A6187" />
      <Path path={geo.roof.ridges} color="#28435E" style="stroke" strokeWidth={1.0} opacity={0.5} />
      <Path path={geo.roof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.roof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      {season === 'winter' && <Path path={geo.roof.frontLeft} color="#FFFFFF" opacity={0.78} />}

      {/* Reading garden benches */}
      {geo.benches.map((bp, i) => (
        <Group key={`lb-${i}`}>
          <Rect x={bp.x - 9} y={bp.y - 3} width={18} height={4} color="#94623F" />
          <Rect x={bp.x - 7} y={bp.y} width={2} height={4} color="#5C3D28" />
          <Rect x={bp.x + 5} y={bp.y} width={2} height={4} color="#5C3D28" />
        </Group>
      ))}
    </Group>
  );
});

/* --------------------------------------------------------------------------
   3. ALOHA MARKET & MARKET SQUARE — Convenience store + colourful awning +
      produce crates + market stalls (18.4, 12.6)
   -------------------------------------------------------------------------- */
const AlohaMarket = memo(function AlohaMarket({
  season,
  timeOfDay,
}: {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const geo = useMemo(() => {
    const plaza = polyPath([g(18.2, 12.4), g(22.6, 12.4), g(22.6, 15.6), g(18.2, 15.6)]);
    const plinth = boxFaces(18.35, 12.55, 2.6, 2.1, 4, 0);
    const store = boxFaces(18.4, 12.6, 2.5, 2.0, 32, 4);
    const awning = awningPaths(store.D, store.C, 0.06, 0.94, 22, 12, 4.5, 5, -1);

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    addStructuredWindow(glass, mullions, trim, store.D, store.C, 0.08, 0.42, 6, 18);
    addStructuredWindow(glass, mullions, trim, store.D, store.C, 0.62, 0.92, 6, 18);

    // Side Market Square vendor stalls (col 21.3, row 12.8 & 14.3)
    const stall1 = boxFaces(21.3, 12.8, 1.05, 0.95, 11, 0);
    const canopy1 = awningPaths(stall1.D, stall1.C, 0, 1, 21, 11, 4, 3, -1);
    const stall2 = boxFaces(21.3, 14.3, 1.05, 0.95, 11, 0);
    const canopy2 = awningPaths(stall2.D, stall2.C, 0, 1, 21, 11, 4, 3, -1);

    const crates = [
      { p: g(18.8, 15.05), c: '#F29E38' },
      { p: g(19.5, 15.05), c: '#E04F4F' },
      { p: g(20.2, 15.05), c: '#73B856' },
      { p: g(21.8, 13.3), c: '#FFD147' },
      { p: g(21.8, 14.8), c: '#FF6B8B' },
    ];

    return {
      plaza,
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      storeL: polyPath(store.left),
      storeR: polyPath(store.right),
      storeT: polyPath(store.top),
      awning,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      door: polyPath(wallQuad(store.D, store.C, 0.44, 0.59, 0, 19)),
      s1L: polyPath(stall1.left), s1R: polyPath(stall1.right), s1T: polyPath(stall1.top), canopy1,
      s2L: polyPath(stall2.left), s2R: polyPath(stall2.right), s2T: polyPath(stall2.top), canopy2,
      crates,
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(18.4, 12.6, 2.5, 2.0, timeOfDay, 1.0), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={geo.plaza} color="#E0CEB4" />
      <Path path={geo.plaza} color="#B8A389" style="stroke" strokeWidth={1.1} />
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />

      <Path path={geo.plinthL} color="#8E8478" />
      <Path path={geo.plinthR} color="#756C61" />
      <Path path={geo.storeL} color="#F7E5C8" />
      <Path path={geo.storeR} color="#E3CFAF" />
      <Path path={geo.storeT} color={season === 'winter' ? '#EEF4F6' : '#E08C58'} />
      <Path path={geo.storeL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.storeR} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.storeT} color={CITY_INK} style="stroke" strokeWidth={1.1} />

      <Path path={geo.door} color="#5C3D28" />
      <Path path={geo.glass} color={win} />
      <Path path={geo.mullions} color="#FFFBF4" style="stroke" strokeWidth={0.9} />
      <Path path={geo.trim} color="#FFFBF4" />
      <Path path={geo.awning.A} color="#D94B43" />
      <Path path={geo.awning.B} color="#FFF8EE" />
      <Path path={geo.awning.A} color={CITY_INK} style="stroke" strokeWidth={0.7} opacity={0.5} />

      {/* Market Square vendor stalls */}
      <Path path={geo.s1L} color="#94623F" />
      <Path path={geo.s1R} color="#754C2E" />
      <Path path={geo.s1T} color="#BF8A5E" />
      <Path path={geo.canopy1.A} color="#3A7CA8" />
      <Path path={geo.canopy1.B} color="#FFF8EE" />

      <Path path={geo.s2L} color="#94623F" />
      <Path path={geo.s2R} color="#754C2E" />
      <Path path={geo.s2T} color="#BF8A5E" />
      <Path path={geo.canopy2.A} color="#4A9446" />
      <Path path={geo.canopy2.B} color="#FFF8EE" />

      {/* Storefront produce crates */}
      {geo.crates.map((cr, i) => (
        <Group key={`cr-${i}`}>
          <Rect x={cr.p.x - 5} y={cr.p.y - 5} width={10} height={6} color="#9A6A42" />
          <Circle cx={cr.p.x - 2} cy={cr.p.y - 6} r={2.8} color={cr.c} />
          <Circle cx={cr.p.x + 2.2} cy={cr.p.y - 5.2} r={2.5} color={shade(cr.c, 1.1)} />
        </Group>
      ))}
    </Group>
  );
});

/* --------------------------------------------------------------------------
   4. ALOHA TRANSIT STOP — Compact bus shelter, bench, route board & lamp (18.4, 8.75)
   -------------------------------------------------------------------------- */
const AlohaTransitStop = memo(function AlohaTransitStop({ timeOfDay }: { timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const pad = polyPath([g(18.2, 8.65), g(20.9, 8.65), g(20.9, 9.6), g(18.2, 9.6)]);
    const roof = boxFaces(18.4, 8.75, 2.2, 0.75, 3, 22);
    const backGlass = polyPath(wallQuad(g(18.4, 8.75), g(20.6, 8.75), 0, 1, 2, 22));
    const posts = [g(18.45, 8.8), g(20.55, 8.8), g(18.45, 9.45), g(20.55, 9.45)];
    const bench = g(19.5, 9.15);
    const signPole = g(20.75, 9.35);
    return {
      pad,
      roofL: polyPath(roof.left),
      roofR: polyPath(roof.right),
      roofT: polyPath(roof.top),
      backGlass,
      posts,
      bench,
      signPole,
    };
  }, []);

  const lit = timeOfDay !== 'day';

  return (
    <Group>
      <Path path={geo.pad} color="#DDD3BE" />
      <Path path={geo.pad} color="#B8AE9A" style="stroke" strokeWidth={1.0} />
      {geo.posts.map((pt, i) => (
        <Rect key={`tp-${i}`} x={pt.x - 1.2} y={pt.y - 22} width={2.4} height={22} color="#4A525C" />
      ))}
      <Path path={geo.backGlass} color={lit ? '#FFE6A3' : '#A6D8E8'} opacity={0.62} />
      {/* Shelter bench */}
      <Rect x={geo.bench.x - 12} y={geo.bench.y - 4} width={24} height={4.5} color="#A6744E" />
      {/* Curved / pitched red shelter roof */}
      <Path path={geo.roofL} color="#C94552" />
      <Path path={geo.roofR} color="#A63642" />
      <Path path={geo.roofT} color="#DF5A67" />
      <Path path={geo.roofT} color={CITY_INK} style="stroke" strokeWidth={1.0} />
      {/* Blue Bus Sign & Route Board */}
      <Rect x={geo.signPole.x - 1} y={geo.signPole.y - 28} width={2} height={28} color="#4A525C" />
      <Rect x={geo.signPole.x - 5.5} y={geo.signPole.y - 34} width={11} height={11} color="#2E75B8" />
      <Rect x={geo.signPole.x - 3} y={geo.signPole.y - 31} width={6} height={5} color="#FFFFFF" />
      {lit && <Circle cx={geo.bench.x} cy={geo.bench.y - 20} r={22} color="#FFE08A" opacity={0.34} />}
    </Group>
  );
});

/* --------------------------------------------------------------------------
   5. SMALL PLAYGROUND — Swings, Slide & Sandbox (18.4, 4.0) 3.7x3.2
   -------------------------------------------------------------------------- */
const AlohaPlayground = memo(function AlohaPlayground({ season }: { season: CitySeason }) {
  const geo = useMemo(() => {
    const lawn = polyPath([g(18.4, 4.0), g(22.1, 4.0), g(22.1, 7.2), g(18.4, 7.2)]);
    const sandboxRim = polyPath([g(18.8, 5.6), g(20.4, 5.6), g(20.4, 6.8), g(18.8, 6.8)]);
    const sand = polyPath([g(18.95, 5.75), g(20.25, 5.75), g(20.25, 6.65), g(18.95, 6.65)]);
    const swingA = g(19.0, 4.6);
    const swingB = g(20.6, 4.6);
    const slideTop = g(21.2, 4.8);
    const slideBot = g(21.6, 6.2);
    return { lawn, sandboxRim, sand, swingA, swingB, slideTop, slideBot };
  }, []);

  return (
    <Group>
      <Path path={geo.lawn} color={season === 'winter' ? '#CBD8DC' : '#96CC68'} opacity={0.78} />
      <Path path={geo.lawn} color="#7A9E5C" style="stroke" strokeWidth={1.2} />
      {/* Sandbox */}
      <Path path={geo.sandboxRim} color="#9C6B42" />
      <Path path={geo.sand} color="#F2D79A" />
      {/* Swing set */}
      <Line p1={vec(geo.swingA.x, geo.swingA.y - 22)} p2={vec(geo.swingB.x, geo.swingB.y - 22)} color="#4A6FD9" strokeWidth={3} />
      <Line p1={vec(geo.swingA.x - 5, geo.swingA.y)} p2={vec(geo.swingA.x, geo.swingA.y - 22)} color="#4A6FD9" strokeWidth={2.4} />
      <Line p1={vec(geo.swingB.x + 5, geo.swingB.y)} p2={vec(geo.swingB.x, geo.swingB.y - 22)} color="#4A6FD9" strokeWidth={2.4} />
      <Line p1={vec(geo.swingA.x + 8, geo.swingA.y - 22)} p2={vec(geo.swingA.x + 8, geo.swingA.y - 6)} color="#5C4A3D" strokeWidth={1} />
      <Line p1={vec(geo.swingA.x + 18, geo.swingA.y - 22)} p2={vec(geo.swingA.x + 18, geo.swingA.y - 6)} color="#5C4A3D" strokeWidth={1} />
      <Rect x={geo.swingA.x + 5} y={geo.swingA.y - 7} width={6} height={2.5} color="#E86252" />
      <Rect x={geo.swingA.x + 15} y={geo.swingA.y - 7} width={6} height={2.5} color="#E86252" />
      {/* Slide */}
      <Rect x={geo.slideTop.x - 2} y={geo.slideTop.y - 18} width={4} height={18} color="#8C5B38" />
      <Line p1={vec(geo.slideTop.x, geo.slideTop.y - 16)} p2={vec(geo.slideBot.x, geo.slideBot.y)} color="#F2B838" strokeWidth={6} />
    </Group>
  );
});

/* --------------------------------------------------------------------------
   6. POCKET PARKS (3 calm breathing green spaces with benches, flowers & trees)
   -------------------------------------------------------------------------- */
export const CityPocketParks = memo(function CityPocketParks({ season }: { season: CitySeason }) {
  const palette = CITY_PALETTES[season];
  const parks = useMemo(() => [
    { path: polyPath([g(8.5, 5.6), g(10.2, 5.6), g(10.2, 8.1), g(8.5, 8.1)]), bench: g(9.35, 6.8), tree: g(9.2, 5.95) },
    { path: polyPath([g(9.8, 12.7), g(12.5, 12.7), g(12.5, 15.1), g(9.8, 15.1)]), bench: g(11.15, 13.9), tree: g(10.4, 13.2) },
    { path: polyPath([g(25.8, 12.8), g(28.7, 12.8), g(28.7, 15.2), g(25.8, 15.2)]), bench: g(27.25, 14.1), tree: g(26.5, 13.3) },
  ], []);

  return (
    <Group>
      {parks.map((pk, i) => (
        <Group key={`pk-${i}`}>
          <Path path={pk.path} color={palette.grass[2]} opacity={0.78} />
          <Path path={pk.path} color={palette.grassDark} style="stroke" strokeWidth={1.1} opacity={0.5} />
          <Rect x={pk.bench.x - 8} y={pk.bench.y - 2} width={16} height={4} color="#94623F" />
          <Circle cx={pk.tree.x} cy={pk.tree.y - 12} r={9} color={palette.leaf} />
          <Circle cx={pk.tree.x - 3} cy={pk.tree.y - 15} r={5} color={palette.leafLight} />
          {season !== 'winter' && (
            <>
              <Circle cx={pk.bench.x + 12} cy={pk.bench.y + 4} r={2.2} color={palette.flowers[i % 4]} />
              <Circle cx={pk.bench.x - 12} cy={pk.bench.y + 5} r={2.0} color={palette.flowers[(i + 1) % 4]} />
            </>
          )}
        </Group>
      ))}
    </Group>
  );
});

export function getNeighbourhoodDepthItems(
  season: CitySeason,
  timeOfDay: CityTimeOfDay,
): CityDepthItem[] {
  return [
    { key: 'new-cafe', depth: 10.6 + 3.2 + 6.2 + 2.2, node: <AlohaCafe season={season} timeOfDay={timeOfDay} /> },
    { key: 'new-library', depth: 3.2 + 3.2 + 12.7 + 2.2, node: <AlohaLibrary season={season} timeOfDay={timeOfDay} /> },
    { key: 'new-market', depth: 18.4 + 2.5 + 12.6 + 2.0, node: <AlohaMarket season={season} timeOfDay={timeOfDay} /> },
    { key: 'new-transit', depth: 18.4 + 2.4 + 8.75 + 0.8, node: <AlohaTransitStop timeOfDay={timeOfDay} /> },
    { key: 'new-playground', depth: 18.4 + 3.7 + 4.0 + 3.2, node: <AlohaPlayground season={season} /> },
  ];
}
