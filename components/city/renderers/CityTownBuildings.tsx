import React, { memo, useMemo } from 'react';
import { Circle, Group, Line, Oval, Path, vec } from '@shopify/react-native-skia';

import {
  CITY_INK,
  CITY_SHADOW_VECTORS,
  CITY_WINDOW_COLORS,
} from '../CityConfig';
import type { CityDepthItem, CitySeason, CityTimeOfDay } from '../CityTypes';
import CityBillboard, { type BillboardIconKind } from '../rendering/CityBillboards';
import {
  addLine,
  addPoly,
  addStructuredWindow,
  addWallCourses,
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
import type { P } from '../rendering/skiaUtils';

/* ============================================================================
   1. ALOHA UNIVERSITY CAMPUS (25.3, 19.6) 4.3x3.8 — Tall 3-Story Winged College
   ============================================================================ */
const AlohaUniversity = memo(function AlohaUniversity({
  season,
  timeOfDay,
}: {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const geo = useMemo(() => {
    const centerPlinth = boxFaces(25.25, 19.55, 4.4, 3.9, 7, 0);
    // Tall 3-story main academic hall + projecting front wings
    const main = boxFaces(25.3, 19.6, 4.3, 2.5, 72, 7);
    const mainRoof = buildPitchedRoof(25.3, 19.6, 4.3, 2.5, 79, 26, 0.15, 0.34);
    const cupola = boxFaces(27.0, 20.4, 0.9, 0.9, 18, 100);
    const cMid: P = { x: (cupola.At.x + cupola.Ct.x) / 2, y: (cupola.At.y + cupola.Ct.y) / 2 };
    const cTip: P = { x: cMid.x, y: cMid.y - 16 };

    const wingW = boxFaces(25.3, 21.8, 1.45, 1.6, 52, 7);
    const roofW = buildPitchedRoof(25.3, 21.8, 1.45, 1.6, 59, 16, 0.1, 0.3);
    const wingE = boxFaces(28.15, 21.8, 1.45, 1.6, 52, 7);
    const roofE = buildPitchedRoof(28.15, 21.8, 1.45, 1.6, 59, 16, 0.1, 0.3);

    const courses = mkPath();
    addWallCourses(courses, main.D, main.C, 6, 68, 7);
    addWallCourses(courses, wingW.D, wingW.C, 6, 48, 7);
    addWallCourses(courses, wingE.D, wingE.C, 6, 48, 7);

    const cols = mkPath();
    [0.36, 0.44, 0.56, 0.64].forEach((t) => addPoly(cols, wallQuad(main.D, main.C, t - 0.02, t + 0.02, 0, 36)));

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    for (const [z0, z1] of [[42, 54], [58, 69]] as const) {
      addStructuredWindow(glass, mullions, trim, main.D, main.C, 0.1, 0.28, z0, z1);
      addStructuredWindow(glass, mullions, trim, main.D, main.C, 0.4, 0.6, z0, z1);
      addStructuredWindow(glass, mullions, trim, main.D, main.C, 0.72, 0.9, z0, z1);
    }
    for (const [z0, z1] of [[8, 22], [29, 43]] as const) {
      addStructuredWindow(glass, mullions, trim, wingW.D, wingW.C, 0.18, 0.82, z0, z1);
      addStructuredWindow(glass, mullions, trim, wingE.D, wingE.C, 0.18, 0.82, z0, z1);
      addStructuredWindow(glass, mullions, trim, wingE.C, wingE.B, 0.18, 0.82, z0, z1);
    }

    const door = polyPath(wallQuad(main.D, main.C, 0.44, 0.56, 0, 26));
    return {
      plinthL: polyPath(centerPlinth.left),
      plinthR: polyPath(centerPlinth.right),
      mL: polyPath(main.left),
      mR: polyPath(main.right),
      mainRoof,
      cupolaL: polyPath(cupola.left),
      cupolaR: polyPath(cupola.right),
      cupolaRoofL: polyPath([cupola.Dt, cupola.Ct, cTip]),
      cupolaRoofR: polyPath([cupola.Ct, cupola.Bt, cTip]),
      wL: polyPath(wingW.left),
      wR: polyPath(wingW.right),
      roofW,
      eL: polyPath(wingE.left),
      eR: polyPath(wingE.right),
      roofE,
      courses: courses.build(),
      cols: cols.build(),
      door,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      billboardPt: { x: cTip.x, y: cTip.y - 4 },
      bookSignPt: lerp(roofW.rA, roofW.rB, 0.5),
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(25.3, 19.6, 4.3, 3.8, timeOfDay, 1.45), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#9C9284" />
      <Path path={geo.plinthR} color="#82786B" />
      <Path path={geo.mL} color="#B54B3E" />
      <Path path={geo.mR} color="#943B30" />
      <Path path={geo.mL} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.mR} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.door} color="#4A2B1D" />
      <Path path={geo.cols} color="#FFFBF4" />

      <Path path={geo.mainRoof.backLeft} color="#28384A" />
      <Path path={geo.mainRoof.backRight} color="#304257" />
      <Path path={geo.mainRoof.frontLeft} color="#39526E" />
      <Path path={geo.mainRoof.frontRight} color="#2B3F54" />
      <Path path={geo.mainRoof.ridges} color="#1E2C3B" style="stroke" strokeWidth={1.0} opacity={0.5} />
      <Path path={geo.mainRoof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.mainRoof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.cupolaL} color="#F7EFE2" />
      <Path path={geo.cupolaR} color="#DFD3C2" />
      <Path path={geo.cupolaRoofL} color="#3B6E68" />
      <Path path={geo.cupolaRoofR} color="#2B544F" />

      <Path path={geo.wL} color="#C45848" />
      <Path path={geo.wR} color="#A34436" />
      <Path path={geo.wL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.wR} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.roofW.frontLeft} color="#3E5875" />
      <Path path={geo.roofW.frontRight} color="#2E445C" />
      <Path path={geo.roofW.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.15} />

      <Path path={geo.eL} color="#C45848" />
      <Path path={geo.eR} color="#A34436" />
      <Path path={geo.eL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.eR} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.roofE.frontLeft} color="#3E5875" />
      <Path path={geo.roofE.frontRight} color="#2E445C" />
      <Path path={geo.roofE.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.15} />

      <Path path={geo.courses} color="#6E241B" style="stroke" strokeWidth={0.75} opacity={0.38} />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.85} />
      <Path path={geo.mullions} color={winP.frame} style="stroke" strokeWidth={0.95} />
      <Path path={geo.trim} color="#FAF3E8" />
      {season === 'winter' && <Path path={geo.mainRoof.frontLeft} color="#FFFFFF" opacity={0.75} />}

      <CityBillboard
        x={geo.billboardPt.x}
        y={geo.billboardPt.y}
        icon="university"
        bgColor="#22354D"
        fgColor="#F5C95B"
        accentColor="#FFFBF4"
        timeOfDay={timeOfDay}
        scale={1.12}
      />
      <CityBillboard
        x={geo.bookSignPt.x}
        y={geo.bookSignPt.y}
        icon="books"
        bgColor="#2E5955"
        fgColor="#FFF8EE"
        accentColor="#F2A33C"
        timeOfDay={timeOfDay}
        scale={0.8}
      />
    </Group>
  );
});

/* ============================================================================
   2. GOVERNOR'S PALACE (9.4, 0.8) 4.8x4.4 — Grand 4-Story Capitol + Copper Dome
   ============================================================================ */
const GovernorBuilding = memo(function GovernorBuilding({ season, timeOfDay }: { season: CitySeason; timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const plinth = boxFaces(9.3, 0.7, 5.0, 4.6, 8, 0);
    const base = boxFaces(9.4, 0.8, 4.8, 4.4, 78, 8); // Grand 3-4 story capitol!
    const upper = boxFaces(10.0, 1.4, 3.6, 3.2, 26, 86);

    const courses = mkPath();
    addWallCourses(courses, base.D, base.C, 8, 74, 9);
    addWallCourses(courses, base.C, base.B, 8, 74, 9);

    const corniceL = polyPath(wallQuad(base.D, base.C, 0, 1, 73, 78.5));
    const corniceR = polyPath(wallQuad(base.C, base.B, 0, 1, 73, 78.5));
    const beltL = polyPath(wallQuad(base.D, base.C, 0, 1, 36, 39));
    const beltR = polyPath(wallQuad(base.C, base.B, 0, 1, 36, 39));

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    for (const [z0, z1] of [[10, 26], [44, 62]] as const) {
      addStructuredWindow(glass, mullions, trim, base.D, base.C, 0.08, 0.22, z0, z1);
      addStructuredWindow(glass, mullions, trim, base.D, base.C, 0.78, 0.92, z0, z1);
      addStructuredWindow(glass, mullions, trim, base.C, base.B, 0.1, 0.3, z0, z1);
      addStructuredWindow(glass, mullions, trim, base.C, base.B, 0.4, 0.6, z0, z1);
      addStructuredWindow(glass, mullions, trim, base.C, base.B, 0.7, 0.9, z0, z1);
    }
    addStructuredWindow(glass, mullions, trim, upper.D, upper.C, 0.16, 0.44, 6, 19);
    addStructuredWindow(glass, mullions, trim, upper.D, upper.C, 0.56, 0.84, 6, 19);

    const cols = mkPath();
    [0.29, 0.38, 0.62, 0.71].forEach((t) => addPoly(cols, wallQuad(base.D, base.C, t - 0.024, t + 0.024, 0, 72)));
    const domeCenter: P = { x: (upper.At.x + upper.Ct.x) / 2, y: (upper.At.y + upper.Ct.y) / 2 };

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      baseL: polyPath(base.left),
      baseR: polyPath(base.right),
      baseTop: polyPath(base.top),
      upperL: polyPath(upper.left),
      upperR: polyPath(upper.right),
      upperTop: polyPath(upper.top),
      courses: courses.build(),
      corniceL,
      corniceR,
      beltL,
      beltR,
      door: polyPath(wallQuad(base.D, base.C, 0.42, 0.58, 0, 28)),
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      cols: cols.build(),
      domeCenter,
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(9.4, 0.8, 4.8, 4.4, timeOfDay, 1.55), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#A69C8E" />
      <Path path={geo.plinthR} color="#8C8375" />
      <Path path={geo.baseL} color="#F2E4D0" />
      <Path path={geo.baseR} color="#D9C7AE" />
      <Path path={geo.courses} color="#B5A188" style="stroke" strokeWidth={0.75} opacity={0.38} />
      <Path path={geo.beltL} color="#FFFBF4" />
      <Path path={geo.beltR} color="#EBE0D0" />
      <Path path={geo.corniceL} color="#FFFBF4" />
      <Path path={geo.corniceR} color="#EBE0D0" />
      <Path path={geo.baseTop} color="#4A5868" />
      <Path path={geo.baseL} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.baseR} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.door} color="#4A2E1F" />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.9} />
      <Path path={geo.mullions} color={winP.frame} style="stroke" strokeWidth={1.0} />
      <Path path={geo.trim} color="#FFFBF4" />
      <Path path={geo.cols} color="#FFFBF4" />
      <Path path={geo.upperL} color="#FAF0E2" />
      <Path path={geo.upperR} color="#E3D4BE" />
      <Path path={geo.upperTop} color="#3B4856" />
      <Oval x={geo.domeCenter.x - 36} y={geo.domeCenter.y - 34} width={72} height={44} color={season === 'winter' ? '#E8F0F2' : '#409488'} />
      <Oval x={geo.domeCenter.x - 22} y={geo.domeCenter.y - 29} width={24} height={16} color="#FFFFFF" opacity={0.22} />
      <Oval x={geo.domeCenter.x - 36} y={geo.domeCenter.y - 34} width={72} height={44} color={CITY_INK} style="stroke" strokeWidth={1.25} />

      <CityBillboard
        x={geo.domeCenter.x}
        y={geo.domeCenter.y - 35}
        icon="crown"
        bgColor="#263850"
        fgColor="#F5C95B"
        accentColor="#FFFBF4"
        timeOfDay={timeOfDay}
        scale={1.0}
      />
    </Group>
  );
});

/* ============================================================================
   3. ROYAL HOSPITAL (17.6, 2.6) 4.8x4.6 — Tall 4-Story Medical Center + Helipad
   ============================================================================ */
const CityHospital = memo(function CityHospital({ season, timeOfDay }: { season: CitySeason; timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const plinth = boxFaces(17.5, 2.5, 5.0, 4.8, 7, 0);
    const b1 = boxFaces(17.6, 2.6, 4.8, 4.6, 86, 7); // Grand 4-story hospital!
    const mansard = boxFaces(17.85, 2.85, 4.3, 4.1, 13, 93);
    const wing = boxFaces(18.2, 6.6, 2.6, 1.0, 24, 0);

    const courses = mkPath();
    addWallCourses(courses, b1.D, b1.C, 6, 84, 7);
    addWallCourses(courses, b1.C, b1.B, 6, 84, 7);

    const bands = mkPath();
    for (const z of [21, 42, 63, 83]) {
      addPoly(bands, wallQuad(b1.D, b1.C, 0, 1, z, z + 2.5));
      addPoly(bands, wallQuad(b1.C, b1.B, 0, 1, z, z + 2.5));
    }

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    for (let fl = 0; fl < 4; fl++) {
      const z0 = 6 + fl * 20.5;
      addStructuredWindow(glass, mullions, trim, b1.D, b1.C, 0.08, 0.3, z0, z0 + 11.5);
      addStructuredWindow(glass, mullions, trim, b1.D, b1.C, 0.7, 0.92, z0, z0 + 11.5);
      if (fl >= 1) addStructuredWindow(glass, mullions, trim, b1.D, b1.C, 0.38, 0.62, z0, z0 + 11.5);
      addStructuredWindow(glass, mullions, trim, b1.C, b1.B, 0.1, 0.34, z0, z0 + 11.5);
      addStructuredWindow(glass, mullions, trim, b1.C, b1.B, 0.42, 0.64, z0, z0 + 11.5);
      addStructuredWindow(glass, mullions, trim, b1.C, b1.B, 0.72, 0.92, z0, z0 + 11.5);
    }
    const roofMid: P = { x: (mansard.At.x + mansard.Ct.x) / 2, y: (mansard.At.y + mansard.Ct.y) / 2 };
    const signPt = lerp(mansard.Dt, mansard.Ct, 0.5);

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      b1L: polyPath(b1.left),
      b1R: polyPath(b1.right),
      mL: polyPath(mansard.left),
      mR: polyPath(mansard.right),
      mTop: polyPath(mansard.top),
      wingL: polyPath(wing.left),
      wingR: polyPath(wing.right),
      wingTop: polyPath(wing.top),
      courses: courses.build(),
      bands: bands.build(),
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      roofMid,
      signPt,
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(17.6, 2.6, 4.8, 4.6, timeOfDay, 1.6), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#A69C8E" />
      <Path path={geo.plinthR} color="#8A8073" />
      <Path path={geo.b1L} color="#C45340" />
      <Path path={geo.b1R} color="#A13E2E" />
      <Path path={geo.courses} color="#75281C" style="stroke" strokeWidth={0.75} opacity={0.4} />
      <Path path={geo.bands} color="#F7EFE2" />
      <Path path={geo.b1L} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.b1R} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.wingL} color="#F7EFE2" />
      <Path path={geo.wingR} color="#DFD3C2" />
      <Path path={geo.wingTop} color="#D93838" />
      <Path path={geo.wingL} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.85} />
      <Path path={geo.mullions} color={winP.frame} style="stroke" strokeWidth={0.95} />
      <Path path={geo.trim} color="#F7EFE2" />

      <Path path={geo.mL} color="#4A5666" />
      <Path path={geo.mR} color="#394452" />
      <Path path={geo.mTop} color={season === 'winter' ? '#E8F0F2' : '#596778'} />
      <Path path={geo.mL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Path path={geo.mR} color={CITY_INK} style="stroke" strokeWidth={1.15} />

      <Oval x={geo.roofMid.x - 22} y={geo.roofMid.y - 11} width={44} height={22} color="#3D4854" />
      <Oval x={geo.roofMid.x - 16} y={geo.roofMid.y - 8} width={32} height={16} color="#F5C94C" style="stroke" strokeWidth={1.8} />

      <CityBillboard
        x={geo.signPt.x}
        y={geo.signPt.y + 4}
        icon="hospital"
        bgColor="#FFFFFF"
        fgColor="#DE3131"
        timeOfDay={timeOfDay}
        scale={1.06}
      />
    </Group>
  );
});

/* ============================================================================
   4. BIG BEN CLOCK TOWER (12.6, 5.6) 2.0x2.0 — Towering Gothic Campanile!
   ============================================================================ */
const BellTower = memo(function BellTower({ timeOfDay }: { timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const plinth = boxFaces(12.5, 5.5, 2.2, 2.2, 12, 0);
    const shaft = boxFaces(12.6, 5.6, 2.0, 2.0, 106, 12);
    const belfry = boxFaces(12.45, 5.45, 2.3, 2.3, 28, 118);

    const ribs = mkPath();
    addWallCourses(ribs, shaft.D, shaft.C, 12, 102, 12);
    addWallCourses(ribs, shaft.C, shaft.B, 12, 102, 12);
    [0.25, 0.5, 0.75].forEach((t) => {
      const pL = lerp(shaft.D, shaft.C, t);
      const pR = lerp(shaft.C, shaft.B, t);
      addLine(ribs, { x: pL.x, y: pL.y - 6 }, { x: pL.x, y: pL.y - 102 });
      addLine(ribs, { x: pR.x, y: pR.y - 6 }, { x: pR.x, y: pR.y - 102 });
    });

    const mid: P = { x: (belfry.At.x + belfry.Ct.x) / 2, y: (belfry.At.y + belfry.Ct.y) / 2 };
    const spireTip: P = { x: mid.x, y: mid.y - 52 };
    const clockL = lerp(belfry.D, belfry.C, 0.5);
    const clockR = lerp(belfry.C, belfry.B, 0.5);
    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      shaftL: polyPath(shaft.left),
      shaftR: polyPath(shaft.right),
      belfryL: polyPath(belfry.left),
      belfryR: polyPath(belfry.right),
      spireL: polyPath([belfry.Dt, belfry.Ct, spireTip]),
      spireR: polyPath([belfry.Ct, belfry.Bt, spireTip]),
      ribs: ribs.build(),
      clockL: { x: clockL.x, y: clockL.y - 14 },
      clockR: { x: clockR.x, y: clockR.y - 14 },
      spireTip,
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(12.6, 5.6, 2.0, 2.0, timeOfDay, 1.85), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const clockGlow = timeOfDay === 'day' ? '#FFFBF0' : '#FFE89E';

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#A69682" />
      <Path path={geo.plinthR} color="#8C7E6C" />
      <Path path={geo.shaftL} color="#DEC7A6" />
      <Path path={geo.shaftR} color="#C2A986" />
      <Path path={geo.ribs} color="#9C8465" style="stroke" strokeWidth={0.85} opacity={0.5} />
      <Path path={geo.shaftL} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.shaftR} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.belfryL} color="#ECD7B8" />
      <Path path={geo.belfryR} color="#D1BA98" />
      <Path path={geo.belfryL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.belfryR} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      {[geo.clockL, geo.clockR].map((cp, i) => (
        <Group key={`clk-${i}`}>
          {timeOfDay !== 'day' && <Circle cx={cp.x} cy={cp.y} r={16} color="#FFE082" opacity={0.42} />}
          <Circle cx={cp.x} cy={cp.y} r={10} color={CITY_INK} />
          <Circle cx={cp.x} cy={cp.y} r={8.2} color={clockGlow} />
          <Line p1={vec(cp.x, cp.y)} p2={vec(cp.x, cp.y - 5.5)} color={CITY_INK} strokeWidth={1.5} />
          <Line p1={vec(cp.x, cp.y)} p2={vec(cp.x + 4, cp.y + 1.5)} color={CITY_INK} strokeWidth={1.5} />
        </Group>
      ))}
      <Path path={geo.spireL} color="#3A4754" />
      <Path path={geo.spireR} color="#28323D" />
      <Path path={geo.spireL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.spireR} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Circle cx={geo.spireTip.x} cy={geo.spireTip.y} r={4} color="#F5C95B" />
    </Group>
  );
});

/* ============================================================================
   5. BOTANICAL GLASS CONSERVATORY (4.6, 0.5) 4.0x2.8
   ============================================================================ */
const GlassConservatory = memo(function GlassConservatory({ timeOfDay }: { timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const base = boxFaces(4.6, 0.5, 4.0, 2.8, 16, 0);
    const glassBox = boxFaces(4.75, 0.65, 3.7, 2.5, 28, 16);
    const ribs = mkPath();
    [0.25, 0.5, 0.75].forEach((t) => {
      const pL = lerp(glassBox.D, glassBox.C, t);
      const pR = lerp(glassBox.C, glassBox.B, t);
      addLine(ribs, pL, { x: pL.x, y: pL.y - 28 });
      addLine(ribs, pR, { x: pR.x, y: pR.y - 28 });
    });
    const domeCenter: P = { x: (glassBox.At.x + glassBox.Ct.x) / 2, y: (glassBox.At.y + glassBox.Ct.y) / 2 };
    const innerTree = g(6.6, 1.9);
    return {
      baseL: polyPath(base.left),
      baseR: polyPath(base.right),
      gL: polyPath(glassBox.left),
      gR: polyPath(glassBox.right),
      gTop: polyPath(glassBox.top),
      ribs: ribs.build(),
      domeCenter,
      innerTree: { x: innerTree.x, y: innerTree.y - 26 },
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(4.6, 0.5, 4.0, 2.8, timeOfDay, 1.05), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const glassCol = timeOfDay === 'day' ? '#95DFEB' : '#FFE499';

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.baseL} color="#E6DDD0" />
      <Path path={geo.baseR} color="#CFC3B2" />
      <Path path={geo.baseL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Path path={geo.baseR} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Circle cx={geo.innerTree.x} cy={geo.innerTree.y} r={16} color="#3B8746" opacity={0.8} />
      <Path path={geo.gL} color={glassCol} opacity={0.78} />
      <Path path={geo.gR} color={shade(glassCol, 0.88)} opacity={0.78} />
      <Path path={geo.gTop} color="#C7F0F7" opacity={0.76} />
      <Path path={geo.ribs} color="#28665A" style="stroke" strokeWidth={1.2} />
      <Path path={geo.gL} color="#28665A" style="stroke" strokeWidth={1.6} />
      <Path path={geo.gR} color="#28665A" style="stroke" strokeWidth={1.6} />
      <Oval x={geo.domeCenter.x - 30} y={geo.domeCenter.y - 24} width={60} height={34} color={glassCol} opacity={0.86} />
      <Oval x={geo.domeCenter.x - 30} y={geo.domeCenter.y - 24} width={60} height={34} color="#28665A" style="stroke" strokeWidth={1.6} />

      <CityBillboard
        x={geo.domeCenter.x}
        y={geo.domeCenter.y - 24}
        icon="leaf"
        bgColor="#265E4E"
        fgColor="#82E07E"
        accentColor="#FFFBF4"
        timeOfDay={timeOfDay}
        scale={0.9}
      />
    </Group>
  );
});

/* ============================================================================
   6. OLD WINDMILL TOWER (3.6, 23.4) 3.2x2.8
   ============================================================================ */
const OldWindmill = memo(function OldWindmill({ timeOfDay }: { timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const plinth = boxFaces(3.8, 23.5, 2.8, 2.6, 8, 0);
    const base = boxFaces(3.95, 23.65, 2.5, 2.3, 66, 8);
    const courses = mkPath();
    addWallCourses(courses, base.D, base.C, 6, 62, 7.5);
    addWallCourses(courses, base.C, base.B, 6, 62, 7.5);
    const mid: P = { x: (base.At.x + base.Ct.x) / 2, y: (base.At.y + base.Ct.y) / 2 };
    const tip: P = { x: mid.x, y: mid.y - 30 };
    const hub = lerp(base.Dt, base.Ct, 0.5);
    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      left: polyPath(base.left),
      right: polyPath(base.right),
      courses: courses.build(),
      roofL: polyPath([base.Dt, base.Ct, tip]),
      roofR: polyPath([base.Ct, base.Bt, tip]),
      door: polyPath(wallQuad(base.D, base.C, 0.38, 0.62, 0, 22)),
      hub: { x: hub.x, y: hub.y + 8 },
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(3.8, 23.5, 2.8, 2.6, timeOfDay, 1.4), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#8D8377" />
      <Path path={geo.plinthR} color="#756C61" />
      <Path path={geo.left} color="#E8DAC6" />
      <Path path={geo.right} color="#CFC0AA" />
      <Path path={geo.courses} color="#A69682" style="stroke" strokeWidth={0.75} opacity={0.45} />
      <Path path={geo.left} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.right} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.door} color="#5C3A26" />
      <Path path={geo.roofL} color="#8C4234" />
      <Path path={geo.roofR} color="#6E3226" />
      <Path path={geo.roofL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Line p1={vec(geo.hub.x - 28, geo.hub.y - 24)} p2={vec(geo.hub.x + 28, geo.hub.y + 24)} color="#6B4226" strokeWidth={4.8} />
      <Line p1={vec(geo.hub.x - 24, geo.hub.y + 28)} p2={vec(geo.hub.x + 24, geo.hub.y - 28)} color="#6B4226" strokeWidth={4.8} />
      <Circle cx={geo.hub.x} cy={geo.hub.y} r={5} color="#4A2E1B" />
    </Group>
  );
});

/* ============================================================================
   7. GRAND PUBLIC LIBRARY (25.5, 10.3) 4.0x2.3 — Tall 3-Story Classical Library
   ============================================================================ */
const PublicLibrary = memo(function PublicLibrary({ timeOfDay }: { timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const plinth = boxFaces(25.42, 10.22, 4.16, 2.46, 6, 0);
    const b = boxFaces(25.5, 10.3, 4.0, 2.3, 60, 6);
    const roof = buildPitchedRoof(25.5, 10.3, 4.0, 2.3, 66, 24, 0.16, 0.36);

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    for (const [z0, z1] of [[8, 25], [34, 52]] as const) {
      addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.08, 0.28, z0, z1);
      addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.72, 0.92, z0, z1);
      addStructuredWindow(glass, mullions, trim, b.C, b.B, 0.16, 0.84, z0, z1);
    }
    addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.38, 0.62, 34, 52);

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      left: polyPath(b.left),
      right: polyPath(b.right),
      roof,
      door: polyPath(wallQuad(b.D, b.C, 0.4, 0.6, 0, 25)),
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      signPt: lerp(roof.rA, roof.rB, 0.5),
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(25.5, 10.3, 4.0, 2.3, timeOfDay, 1.3), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#9C958B" />
      <Path path={geo.plinthR} color="#827B72" />
      <Path path={geo.left} color="#EAE3D8" />
      <Path path={geo.right} color="#D4CBBF" />
      <Path path={geo.left} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.right} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.door} color="#2E5680" />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.9} />
      <Path path={geo.mullions} color={winP.frame} style="stroke" strokeWidth={1.0} />
      <Path path={geo.trim} color="#FFFBF4" />
      <Path path={geo.roof.backLeft} color="#284A6E" />
      <Path path={geo.roof.backRight} color="#2E547D" />
      <Path path={geo.roof.frontLeft} color="#3B6B9E" />
      <Path path={geo.roof.frontRight} color="#2C527A" />
      <Path path={geo.roof.ridges} color="#1E3B59" style="stroke" strokeWidth={1.0} opacity={0.5} />
      <Path path={geo.roof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.roof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.2} />

      <CityBillboard
        x={geo.signPt.x}
        y={geo.signPt.y}
        icon="books"
        bgColor="#284A6E"
        fgColor="#FFF8EE"
        accentColor="#F5C95B"
        timeOfDay={timeOfDay}
        scale={0.95}
      />
    </Group>
  );
});

/* ============================================================================
   8. MULTI-STORY STRUCTURED HERITAGE SHOP / TOWNHOUSE / HALL (3-4 floors!)
   ============================================================================ */
const StructuredHeritageBuilding = memo(function StructuredHeritageBuilding({
  col,
  row,
  w,
  d,
  floors,
  wall,
  roofCol,
  awningCol,
  timeOfDay,
  halfTimber = false,
  billboardIcon,
  billboardBg,
  billboardFg,
}: {
  col: number;
  row: number;
  w: number;
  d: number;
  floors: 2 | 3 | 4;
  wall: string;
  roofCol: string;
  awningCol: string;
  timeOfDay: CityTimeOfDay;
  halfTimber?: boolean;
  billboardIcon?: BillboardIconKind;
  billboardBg?: string;
  billboardFg?: string;
}) {
  const h = floors * 22;
  const geo = useMemo(() => {
    const plinth = boxFaces(col - 0.05, row - 0.05, w + 0.1, d + 0.1, 6, 0);
    const b = boxFaces(col, row, w, d, h, 6);
    const roof = buildPitchedRoof(col, row, w, d, h + 6, 24, 0.15, 0.36);
    const ch = boxFaces(col + w * 0.68, row + d * 0.2, 0.36, 0.36, 16, h + 15);

    const courses = mkPath();
    if (halfTimber) {
      addWallCourses(courses, b.D, b.C, 22, h, 22);
      addWallCourses(courses, b.C, b.B, 22, h, 22);
      [0.33, 0.66].forEach((t) => {
        const pL = lerp(b.D, b.C, t);
        const pR = lerp(b.C, b.B, t);
        addLine(courses, { x: pL.x, y: pL.y - 22 }, { x: pL.x, y: pL.y - h });
        addLine(courses, { x: pR.x, y: pR.y - 22 }, { x: pR.x, y: pR.y - h });
      });
    } else {
      addWallCourses(courses, b.D, b.C, 6, h - 3, 7);
      addWallCourses(courses, b.C, b.B, 6, h - 3, 7);
    }

    const awning = awningPaths(b.D, b.C, 0.14, 0.86, 22, 9.5, 4, 4, -1);
    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    for (let fl = 0; fl < floors; fl++) {
      const z0 = 6 + fl * 21.5;
      const z1 = Math.min(h - 4, z0 + 12.5);
      if (fl === 0) {
        addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.1, 0.34, z0, z1);
        addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.66, 0.9, z0, z1);
      } else {
        addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.12, 0.42, z0, z1);
        addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.58, 0.88, z0, z1);
      }
      addStructuredWindow(glass, mullions, trim, b.C, b.B, 0.16, 0.44, z0, z1);
      addStructuredWindow(glass, mullions, trim, b.C, b.B, 0.56, 0.84, z0, z1);
    }

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      left: polyPath(b.left),
      right: polyPath(b.right),
      courses: courses.build(),
      roof,
      chL: polyPath(ch.left),
      chR: polyPath(ch.right),
      chTop: polyPath(ch.top),
      door: polyPath(wallQuad(b.D, b.C, 0.4, 0.6, 0, 20)),
      awning,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      signPt: lerp(roof.rA, roof.rB, 0.5),
    };
  }, [col, row, w, d, h, floors, halfTimber]);

  const shadow = useMemo(() => dynamicShadowPath(col, row, w, d, timeOfDay, 1.0 + floors * 0.14), [col, row, w, d, timeOfDay, floors]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#8E8478" />
      <Path path={geo.plinthR} color="#756C61" />
      <Path path={geo.left} color={wall} />
      <Path path={geo.right} color={shade(wall, 0.86)} />
      <Path
        path={geo.courses}
        color={halfTimber ? '#4A301F' : shade(wall, 0.7)}
        style="stroke"
        strokeWidth={halfTimber ? 2.1 : 0.75}
        opacity={halfTimber ? 0.82 : 0.35}
      />
      <Path path={geo.left} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.right} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.door} color="#543624" />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.85} />
      <Path path={geo.mullions} color={winP.frame} style="stroke" strokeWidth={0.95} />
      <Path path={geo.trim} color="#FAF3E8" />
      <Path path={geo.awning.A} color={awningCol} />
      <Path path={geo.awning.B} color="#FFF8EE" />
      <Path path={geo.roof.backLeft} color={shade(roofCol, 0.76)} />
      <Path path={geo.roof.backRight} color={shade(roofCol, 0.82)} />
      <Path path={geo.roof.frontLeft} color={roofCol} />
      <Path path={geo.roof.frontRight} color={shade(roofCol, 0.84)} />
      <Path path={geo.roof.ridges} color={shade(roofCol, 0.65)} style="stroke" strokeWidth={1.0} opacity={0.5} />
      <Path path={geo.roof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.roof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.chL} color="#A64838" />
      <Path path={geo.chR} color="#823528" />
      <Path path={geo.chTop} color="#592219" />

      {billboardIcon && (
        <CityBillboard
          x={geo.signPt.x}
          y={geo.signPt.y}
          icon={billboardIcon}
          bgColor={billboardBg ?? '#3B3028'}
          fgColor={billboardFg ?? '#FFF8EE'}
          timeOfDay={timeOfDay}
          scale={0.88}
        />
      )}
    </Group>
  );
});

/* ============================================================================
   9. PRAYER HALL (2.2, 11.4) 4.8x3.6 & BIG MARKET STALLS (18.5, 12.5)
   ============================================================================ */
const PrayerHall = memo(function PrayerHall({ season, timeOfDay }: { season: CitySeason; timeOfDay: CityTimeOfDay }) {
  const geo = useMemo(() => {
    const plinth = boxFaces(2.1, 11.3, 5.0, 3.8, 7, 0);
    const b = boxFaces(2.2, 11.4, 4.8, 3.6, 52, 7);
    const min = boxFaces(2.4, 11.6, 0.65, 0.65, 52, 59);
    const domeCenter: P = { x: (b.At.x + b.Ct.x) / 2, y: (b.At.y + b.Ct.y) / 2 };
    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.12, 0.28, 12, 36);
    addStructuredWindow(glass, mullions, trim, b.D, b.C, 0.72, 0.88, 12, 36);
    addStructuredWindow(glass, mullions, trim, b.C, b.B, 0.16, 0.42, 12, 36);
    addStructuredWindow(glass, mullions, trim, b.C, b.B, 0.58, 0.84, 12, 36);

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      left: polyPath(b.left),
      right: polyPath(b.right),
      top: polyPath(b.top),
      minL: polyPath(min.left),
      minR: polyPath(min.right),
      minTop: { x: (min.At.x + min.Ct.x) / 2, y: (min.At.y + min.Ct.y) / 2 },
      door: polyPath(wallQuad(b.D, b.C, 0.38, 0.62, 0, 28)),
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      domeCenter,
    };
  }, []);

  const shadow = useMemo(() => dynamicShadowPath(2.2, 11.4, 4.8, 3.6, timeOfDay, 1.3), [timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winP = CITY_WINDOW_COLORS[timeOfDay];
  const win = timeOfDay === 'day' ? winP.glass : winP.lit;

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#A69C8E" />
      <Path path={geo.plinthR} color="#8C8375" />
      <Path path={geo.left} color="#F7EFE2" />
      <Path path={geo.right} color="#E3D6C3" />
      <Path path={geo.top} color="#D4C5AE" />
      <Path path={geo.left} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.right} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.door} color="#5C4230" />
      <Path path={geo.glass} color={win} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.85} />
      <Path path={geo.mullions} color="#FFFBF4" style="stroke" strokeWidth={0.95} />
      <Path path={geo.trim} color="#FFFBF4" />
      <Oval x={geo.domeCenter.x - 32} y={geo.domeCenter.y - 30} width={64} height={40} color={season === 'winter' ? '#E8F0F2' : '#409689'} />
      <Oval x={geo.domeCenter.x - 32} y={geo.domeCenter.y - 30} width={64} height={40} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.minL} color="#F5EDE0" />
      <Path path={geo.minR} color="#E0D3BF" />
      <Path path={geo.minL} color={CITY_INK} style="stroke" strokeWidth={1.0} />
      <Circle cx={geo.minTop.x} cy={geo.minTop.y - 5} r={7.5} color={season === 'winter' ? '#E8F0F2' : '#409689'} />

      <CityBillboard
        x={geo.domeCenter.x}
        y={geo.domeCenter.y - 32}
        icon="crescent"
        bgColor="#285E56"
        fgColor="#FFF8E6"
        accentColor="#F5C95B"
        timeOfDay={timeOfDay}
        scale={0.84}
      />
    </Group>
  );
});

const BigMarketStalls = memo(function BigMarketStalls({ timeOfDay }: { timeOfDay: CityTimeOfDay }) {
  const stalls = useMemo(() => {
    const specs = [
      { col: 18.6, row: 12.6, colorA: '#D93838', goods: '#F2A33C' },
      { col: 20.1, row: 12.6, colorA: '#2E70B0', goods: '#73B856' },
      { col: 21.5, row: 12.6, colorA: '#E69524', goods: '#FF6B8B' },
      { col: 18.6, row: 14.3, colorA: '#38853A', goods: '#FFD147' },
      { col: 20.1, row: 14.3, colorA: '#854B9E', goods: '#F08CA8' },
      { col: 21.5, row: 14.3, colorA: '#D95D2E', goods: '#8CD1E0' },
    ];
    return specs.map((s, idx) => {
      const counter = boxFaces(s.col, s.row, 1.12, 1.0, 12, 0);
      const canopy = awningPaths(counter.D, counter.C, 0, 1, 24, 14, 5, 4, -1);
      const goodsPt = g(s.col + 0.55, s.row + 0.55);
      return {
        key: `st-${idx}`,
        counterL: polyPath(counter.left),
        counterR: polyPath(counter.right),
        counterTop: polyPath(counter.top),
        canopy,
        colorA: s.colorA,
        goods: s.goods,
        goodsPt: { x: goodsPt.x, y: goodsPt.y - 13 },
      };
    });
  }, []);

  const signAnchor = g(20.4, 12.3);

  return (
    <Group>
      {stalls.map((st) => (
        <Group key={st.key}>
          <Path path={st.counterL} color="#94623F" />
          <Path path={st.counterR} color="#754C2E" />
          <Path path={st.counterTop} color="#BF8A5E" />
          <Path path={st.counterL} color={CITY_INK} style="stroke" strokeWidth={0.9} />
          <Circle cx={st.goodsPt.x - 4} cy={st.goodsPt.y} r={3.5} color={st.goods} />
          <Circle cx={st.goodsPt.x + 4} cy={st.goodsPt.y + 1} r={3.5} color={st.goods} />
          <Path path={st.canopy.A} color={st.colorA} />
          <Path path={st.canopy.B} color="#FFF7EB" />
          {timeOfDay !== 'day' && <Circle cx={st.goodsPt.x} cy={st.goodsPt.y - 12} r={11} color="#FFE08A" opacity={0.44} />}
        </Group>
      ))}
      <CityBillboard
        x={signAnchor.x}
        y={signAnchor.y - 20}
        icon="market"
        bgColor="#B83B32"
        fgColor="#FFF8EE"
        accentColor="#FFD147"
        timeOfDay={timeOfDay}
        scale={0.86}
      />
    </Group>
  );
});

export function getTownBuildingDepthItems(
  season: CitySeason,
  timeOfDay: CityTimeOfDay,
): CityDepthItem[] {
  return [
    { key: 'civic-governor', depth: 9.4 + 4.8 + 0.8 + 4.4, node: <GovernorBuilding season={season} timeOfDay={timeOfDay} /> },
    { key: 'civic-hospital', depth: 17.6 + 4.8 + 2.6 + 4.6, node: <CityHospital season={season} timeOfDay={timeOfDay} /> },
    { key: 'civic-belltower', depth: 12.6 + 2.0 + 5.6 + 2.0, node: <BellTower timeOfDay={timeOfDay} /> },
    { key: 'civic-conservatory', depth: 4.6 + 4.0 + 0.5 + 2.8, node: <GlassConservatory timeOfDay={timeOfDay} /> },
    { key: 'civic-library', depth: 25.5 + 4.0 + 10.3 + 2.3, node: <PublicLibrary timeOfDay={timeOfDay} /> },
    { key: 'civic-windmill', depth: 3.6 + 3.2 + 23.4 + 2.8, node: <OldWindmill timeOfDay={timeOfDay} /> },
    { key: 'civic-prayerhall', depth: 2.2 + 4.8 + 11.4 + 3.6, node: <PrayerHall season={season} timeOfDay={timeOfDay} /> },
    { key: 'civic-market', depth: 22.8 + 15.6, node: <BigMarketStalls timeOfDay={timeOfDay} /> },
    { key: 'civic-university', depth: 25.3 + 4.3 + 19.6 + 3.8, node: <AlohaUniversity season={season} timeOfDay={timeOfDay} /> },
    // Tall multi-floor heritage shops & gathering hall
    { key: 'shop-bakery', depth: 9.4 + 2.8 + 5.6 + 2.0, node: <StructuredHeritageBuilding col={9.4} row={5.6} w={2.8} d={2.0} floors={3} wall="#FCE6CC" roofCol="#C9583E" awningCol="#E07A2F" timeOfDay={timeOfDay} billboardIcon="bakery" billboardBg="#7A4326" billboardFg="#FFF5E2" /> },
    { key: 'shop-bookshop', depth: 10.4 + 2.2 + 12.5 + 2.9, node: <StructuredHeritageBuilding col={10.4} row={12.5} w={2.2} d={2.9} floors={3} wall="#DCEBE8" roofCol="#3B6E68" awningCol="#2E7A70" timeOfDay={timeOfDay} billboardIcon="books" billboardBg="#26544F" billboardFg="#FFF8EE" /> },
    { key: 'hall-gathering', depth: 20.4 + 2.2 + 18.6 + 3.6, node: <StructuredHeritageBuilding col={20.4} row={18.6} w={2.2} d={3.6} floors={3} wall="#F2DFC4" roofCol="#7A4332" awningCol="#3A7350" timeOfDay={timeOfDay} halfTimber /> },
  ];
}
