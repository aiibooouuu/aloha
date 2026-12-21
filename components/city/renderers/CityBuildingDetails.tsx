import React, { memo, useMemo } from 'react';
import { Circle, Group, Path, Rect } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import {
  CITY_INK,
  CITY_SHADOW_VECTORS,
  CITY_WINDOW_COLORS,
} from '../CityConfig';
import type {
  CityBuilding,
  CityResident,
  CitySeason,
  CityTimeOfDay,
} from '../CityTypes';
import CityBillboard from '../rendering/CityBillboards';
import {
  addPoly,
  addStructuredWindow,
  addWallCourses,
  awningPaths,
  boxFaces,
  buildPitchedRoof,
  dynamicShadowPath,
  g,
  hashString,
  lerp,
  mkPath,
  polyPath,
  shade,
  wallQuad,
} from '../rendering/skiaUtils';
import type { P } from '../rendering/skiaUtils';

const FRIEND_WALL_THEMES = [
  { wall: '#F5E8D5', accent: '#C45A46', roof: '#8A4236' }, // Warm Cream & Terracotta
  { wall: '#E3ECE6', accent: '#3F7D6A', roof: '#3B5263' }, // Soft Sage & Slate
  { wall: '#F4DFD5', accent: '#4876A6', roof: '#46586B' }, // Blush Limestone & Blue-Slate
  { wall: '#EFE4CE', accent: '#B87638', roof: '#7D4838' }, // Honey Stucco & Cedar
  { wall: '#E8E2ED', accent: '#7D5499', roof: '#4B445C' }, // Soft Lavender Stone & Plum Slate
  { wall: '#E2EBF0', accent: '#3B828C', roof: '#385466' }, // Coastal Mist & Deep Slate
];

type Props = {
  building: CityBuilding;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
  residents?: CityResident[];
};

/* ============================================================================
   1. YOUR HOME — Tall 2.5-Story Storybook Craftsman Villa with Side Bay Wing,
      Dormer, Terracotta Gable Roof, Chimney, Porch & Pixelated Home Sign
   ============================================================================ */
const HomeBuilding = memo(function HomeBuilding({
  building,
  season,
  timeOfDay,
}: {
  building: CityBuilding;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const { col, row } = building.position;
  const w = building.width;
  const d = building.depth;
  const plinthH = 8;
  const wallH = 52; // Taller 2-story home!
  const totalZ = plinthH + wallH;

  const geo = useMemo(() => {
    const plinth = boxFaces(col - 0.05, row - 0.05, w + 0.1, d + 0.1, plinthH, 0);
    const body = boxFaces(col, row, w * 0.78, d, wallH, plinthH);
    const roof = buildPitchedRoof(col, row, w * 0.78, d, totalZ, 30, 0.16, 0.34);

    // Side conservatory / sunroom bay wing
    const sideWing = boxFaces(col + w * 0.74, row + 0.3, w * 0.3, d - 0.5, 36, plinthH);
    const sideRoof = buildPitchedRoof(col + w * 0.74, row + 0.3, w * 0.3, d - 0.5, plinthH + 36, 15, 0.1, 0.25);

    // Roof dormer window box facing front
    const dormer = boxFaces(col + 0.75, row + d - 0.85, 0.9, 0.75, 14, totalZ + 3);
    const ch = boxFaces(col + w * 0.48, row + d * 0.18, 0.42, 0.42, 24, totalZ + 12);

    const courses = mkPath();
    addWallCourses(courses, body.D, body.C, 6, wallH - 3, 6.5);
    addWallCourses(courses, body.C, body.B, 6, wallH - 3, 6.5);

    const belt = polyPath(wallQuad(body.D, body.C, 0, 1, 26, 28.5));
    const porchFloor = polyPath([
      lerp(plinth.D, plinth.C, 0.2),
      lerp(plinth.D, plinth.C, 0.62),
      { x: lerp(plinth.D, plinth.C, 0.62).x - 12, y: lerp(plinth.D, plinth.C, 0.62).y + 6 },
      { x: lerp(plinth.D, plinth.C, 0.2).x - 12, y: lerp(plinth.D, plinth.C, 0.2).y + 6 },
    ]);
    const door = polyPath(wallQuad(body.D, body.C, 0.38, 0.62, 0, 24));
    const doorFrame = polyPath(wallQuad(body.D, body.C, 0.35, 0.65, 0, 25.5));
    const porchAwning = awningPaths(body.D, body.C, 0.26, 0.74, 27, 11, 5, 4, -1);

    const glass = mkPath();
    const mullions = mkPath();
    const winTrim = mkPath();
    // Floor 1 windows
    addStructuredWindow(glass, mullions, winTrim, body.D, body.C, 0.08, 0.28, 8, 21);
    addStructuredWindow(glass, mullions, winTrim, body.D, body.C, 0.74, 0.92, 8, 21);
    // Floor 2 windows
    addStructuredWindow(glass, mullions, winTrim, body.D, body.C, 0.1, 0.34, 33, 46);
    addStructuredWindow(glass, mullions, winTrim, body.D, body.C, 0.62, 0.88, 33, 46);
    // Side wing & dormer windows
    addStructuredWindow(glass, mullions, winTrim, sideWing.D, sideWing.C, 0.16, 0.84, 9, 25);
    addStructuredWindow(glass, mullions, winTrim, sideWing.C, sideWing.B, 0.16, 0.84, 9, 25);
    addStructuredWindow(glass, mullions, winTrim, dormer.D, dormer.C, 0.18, 0.82, 2, 11);

    const fence = mkPath();
    const fp0 = g(col - 0.15, row + d + 0.36);
    const fp1 = g(col + w * 0.28, row + d + 0.36);
    const fp2 = g(col + w * 0.66, row + d + 0.36);
    const fp3 = g(col + w + 0.15, row + d + 0.36);
    [
      [fp0, fp1],
      [fp2, fp3],
    ].forEach(([a, b]) => addPoly(fence, wallQuad(a, b, 0, 1, 2, 10)));

    const mailbox = g(col + w * 0.74, row + d + 0.46);
    const porchLamp = lerp(body.D, body.C, 0.67);
    const signAnchor = { x: (roof.rA.x + roof.rB.x) / 2, y: (roof.rA.y + roof.rB.y) / 2 - 1 };

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      bodyL: polyPath(body.left),
      bodyR: polyPath(body.right),
      belt,
      sideL: polyPath(sideWing.left),
      sideR: polyPath(sideWing.right),
      sideRoof,
      dormerL: polyPath(dormer.left),
      dormerR: polyPath(dormer.right),
      dormerT: polyPath(dormer.top),
      courses: courses.build(),
      porchFloor,
      door,
      doorFrame,
      porchAwning,
      glass: glass.build(),
      mullions: mullions.build(),
      winTrim: winTrim.build(),
      roof,
      chL: polyPath(ch.left),
      chR: polyPath(ch.right),
      chTop: polyPath(ch.top),
      fence: fence.build(),
      mailbox,
      porchLamp: { x: porchLamp.x, y: porchLamp.y - 22 },
      smoke: { x: (ch.At.x + ch.Ct.x) / 2, y: (ch.At.y + ch.Ct.y) / 2 - 5 },
      signAnchor,
    };
  }, [col, row, w, d, totalZ]);

  const shadow = useMemo(() => dynamicShadowPath(col, row, w, d, timeOfDay, 1.25), [col, row, w, d, timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winPalette = CITY_WINDOW_COLORS[timeOfDay];
  const winColor = timeOfDay === 'day' ? winPalette.glass : winPalette.lit;
  const winter = season === 'winter';

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#9C9284" />
      <Path path={geo.plinthR} color="#82786B" />

      <Path path={geo.bodyL} color={shade(building.color, 0.96)} />
      <Path path={geo.bodyR} color={building.accentColor} />
      <Path path={geo.courses} color="#A6876C" style="stroke" strokeWidth={0.75} opacity={0.35} />
      <Path path={geo.belt} color="#FFFBF4" />
      <Path path={geo.bodyL} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.bodyR} color={CITY_INK} style="stroke" strokeWidth={1.25} />

      <Path path={geo.sideL} color="#F7EBDC" />
      <Path path={geo.sideR} color="#E3D2BE" />
      <Path path={geo.sideL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Path path={geo.sideR} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Path path={geo.sideRoof.frontLeft} color={shade(building.roofColor, 0.94)} />
      <Path path={geo.sideRoof.frontRight} color={building.roofColor} />
      <Path path={geo.sideRoof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.1} />

      <Path path={geo.porchFloor} color="#CFC0AB" />
      <Path path={geo.doorFrame} color="#FAF2E4" />
      <Path path={geo.door} color="#6E412A" />
      <Path path={geo.porchAwning.A} color={building.roofColor} />
      <Path path={geo.porchAwning.B} color="#FFF8EE" />

      <Path path={geo.roof.backLeft} color={shade(building.roofColor, 0.76)} />
      <Path path={geo.roof.backRight} color={shade(building.roofColor, 0.82)} />
      <Path path={geo.roof.frontLeft} color={shade(building.roofColor, 0.96)} />
      <Path path={geo.roof.frontRight} color={building.roofColor} />
      <Path path={geo.roof.ridges} color={shade(building.roofColor, 0.7)} style="stroke" strokeWidth={1.1} opacity={0.55} />
      <Path path={geo.roof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.roof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      {winter && (
        <>
          <Path path={geo.roof.frontLeft} color="#FFFFFF" opacity={0.78} />
          <Path path={geo.roof.frontRight} color="#FFFFFF" opacity={0.82} />
        </>
      )}

      <Path path={geo.dormerL} color="#F7EBDC" />
      <Path path={geo.dormerR} color="#E3D2BE" />
      <Path path={geo.dormerT} color={shade(building.roofColor, 0.85)} />
      <Path path={geo.dormerL} color={CITY_INK} style="stroke" strokeWidth={1.0} />

      <Path path={geo.glass} color={winColor} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.95} />
      <Path path={geo.mullions} color={winPalette.frame} style="stroke" strokeWidth={1.05} />
      <Path path={geo.winTrim} color={winPalette.frame} />

      <Path path={geo.chL} color="#A85240" />
      <Path path={geo.chR} color="#873F30" />
      <Path path={geo.chTop} color="#5C291E" />
      <Path path={geo.chL} color={CITY_INK} style="stroke" strokeWidth={1.0} />
      {(winter || timeOfDay === 'night') && (
        <Group opacity={0.48}>
          <Circle cx={geo.smoke.x} cy={geo.smoke.y} r={4} color="#F7F4EF" />
          <Circle cx={geo.smoke.x + 4} cy={geo.smoke.y - 8} r={5.5} color="#F7F4EF" />
        </Group>
      )}

      {timeOfDay !== 'day' && (
        <Circle cx={geo.porchLamp.x} cy={geo.porchLamp.y} r={13} color="#FFD98A" opacity={0.48} />
      )}
      <Circle cx={geo.porchLamp.x} cy={geo.porchLamp.y} r={2.8} color={timeOfDay === 'day' ? '#F3D9A4' : '#FFF4BD'} />
      <Path path={geo.fence} color="#F5ECE0" />
      <Path path={geo.fence} color={CITY_INK} style="stroke" strokeWidth={0.9} />
      <Rect x={geo.mailbox.x - 1.2} y={geo.mailbox.y - 10} width={2.4} height={10} color="#5C4230" />
      <Rect x={geo.mailbox.x - 4} y={geo.mailbox.y - 13} width={8} height={4.2} color="#D94538" />

      <CityBillboard
        x={geo.signAnchor.x}
        y={geo.signAnchor.y}
        icon="home"
        bgColor="#FFF4E4"
        fgColor="#C45840"
        accentColor="#F5C95B"
        timeOfDay={timeOfDay}
        scale={0.84}
      />
    </Group>
  );
});

/* ============================================================================
   2. ALOHA GYM — Grand 3-Story Modern Athletic Center with Glass Atrium,
      Floor Bands, Skylight Monitor & Pixelated BARBELL Billboard
   ============================================================================ */
const GymBuilding = memo(function GymBuilding({
  building,
  season,
  timeOfDay,
}: {
  building: CityBuilding;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const { col, row } = building.position;
  const w = building.width;
  const d = building.depth;
  const plinthH = 7;
  const h = 88; // Tall 3-story athletic complex!

  const geo = useMemo(() => {
    const plinth = boxFaces(col - 0.05, row - 0.05, w + 0.1, d + 0.1, plinthH, 0);
    const f = boxFaces(col, row, w, d * 0.78, h, plinthH);
    const atrium = boxFaces(col + 0.55, row + d * 0.72, w - 1.1, d * 0.34, 38, plinthH);
    const deck = boxFaces(col + 0.55, row + 0.35, w - 1.1, d * 0.45, 16, plinthH + h);

    const stripeL = polyPath(wallQuad(f.D, f.C, 0, 1, h - 9, h - 2.5));
    const stripeR = polyPath(wallQuad(f.C, f.B, 0, 1, h - 9, h - 2.5));
    const midBandL = polyPath(wallQuad(f.D, f.C, 0, 1, 44, 47.5));
    const midBandR = polyPath(wallQuad(f.C, f.B, 0, 1, 44, 47.5));
    const atriumBand = polyPath(wallQuad(atrium.D, atrium.C, 0, 1, 33, 38));

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    // 3 floors of wide athletic windows
    for (const [z0, z1] of [[10, 34], [52, 74]] as const) {
      addStructuredWindow(glass, mullions, trim, f.D, f.C, 0.06, 0.28, z0, z1);
      addStructuredWindow(glass, mullions, trim, f.D, f.C, 0.72, 0.94, z0, z1);
      addStructuredWindow(glass, mullions, trim, f.C, f.B, 0.1, 0.46, z0, z1);
      addStructuredWindow(glass, mullions, trim, f.C, f.B, 0.54, 0.9, z0, z1);
    }
    addStructuredWindow(glass, mullions, trim, f.D, f.C, 0.35, 0.65, 52, 74);
    addStructuredWindow(glass, mullions, trim, atrium.D, atrium.C, 0.08, 0.34, 5, 29);
    addStructuredWindow(glass, mullions, trim, atrium.D, atrium.C, 0.66, 0.92, 5, 29);
    addPoly(glass, wallQuad(deck.D, deck.C, 0.1, 0.9, 3, 12));

    const glassDoor = polyPath(wallQuad(atrium.D, atrium.C, 0.39, 0.61, 0, 28));
    const awning = awningPaths(atrium.D, atrium.C, 0.32, 0.68, 30, 10, 4, 4, -1);
    const billboardPt: P = { x: (deck.At.x + deck.Ct.x) / 2, y: (deck.At.y + deck.Ct.y) / 2 };

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      leftWall: polyPath(f.left),
      rightWall: polyPath(f.right),
      roofFlat: polyPath(f.top),
      atriumL: polyPath(atrium.left),
      atriumR: polyPath(atrium.right),
      atriumTop: polyPath(atrium.top),
      atriumBand,
      deckLeft: polyPath(deck.left),
      deckRight: polyPath(deck.right),
      deckTop: polyPath(deck.top),
      stripeL,
      stripeR,
      midBandL,
      midBandR,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      glassDoor,
      awning,
      billboardPt,
    };
  }, [col, row, w, d]);

  const shadow = useMemo(() => dynamicShadowPath(col, row, w, d, timeOfDay, 1.35), [col, row, w, d, timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winPalette = CITY_WINDOW_COLORS[timeOfDay];
  const glassColor = timeOfDay === 'day' ? winPalette.glass : winPalette.lit;
  const winter = season === 'winter';

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#787D85" />
      <Path path={geo.plinthR} color="#60656E" />

      <Path path={geo.leftWall} color={shade(building.color, 0.94)} />
      <Path path={geo.rightWall} color={building.accentColor} />
      <Path path={geo.midBandL} color="#F7EFE2" />
      <Path path={geo.midBandR} color="#E6DDD0" />
      <Path path={geo.stripeL} color="#E8622C" />
      <Path path={geo.stripeR} color="#CC4E1E" />
      <Path path={geo.leftWall} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.rightWall} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.roofFlat} color={building.roofColor} />

      <Path path={geo.deckLeft} color="#E8DFD2" />
      <Path path={geo.deckRight} color="#CFC3B4" />
      <Path path={geo.deckTop} color={shade(building.roofColor, 1.1)} />
      <Path path={geo.deckLeft} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      <Path path={geo.deckRight} color={CITY_INK} style="stroke" strokeWidth={1.1} />
      {winter && <Path path={geo.deckTop} color="#FFFFFF" opacity={0.82} />}

      <Path path={geo.atriumL} color="#F2E9DC" />
      <Path path={geo.atriumR} color="#DCD0C0" />
      <Path path={geo.atriumTop} color="#665C52" />
      <Path path={geo.atriumBand} color="#E8622C" />
      <Path path={geo.atriumL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.atriumR} color={CITY_INK} style="stroke" strokeWidth={1.2} />

      <Path path={geo.glass} color={glassColor} opacity={0.92} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.95} />
      <Path path={geo.mullions} color="#4A545E" style="stroke" strokeWidth={1.1} />
      <Path path={geo.trim} color="#E8DFD0" />
      <Path path={geo.glassDoor} color={shade(glassColor, 0.82)} />
      <Path path={geo.glassDoor} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      <Path path={geo.awning.A} color="#E8622C" />
      <Path path={geo.awning.B} color="#FFF8EE" />

      <CityBillboard
        x={geo.billboardPt.x}
        y={geo.billboardPt.y}
        icon="barbell"
        bgColor="#2E343D"
        fgColor="#FF7A3D"
        timeOfDay={timeOfDay}
        scale={1.12}
      />
    </Group>
  );
});

/* ============================================================================
   3. MUSIC CENTER — Grand 3-Story Concert Hall with Illuminated Box-Office
      Pavilion, Tall Auditorium Windows & Pixelated MUSIC NOTE Billboard
   ============================================================================ */
const MusicBuilding = memo(function MusicBuilding({
  building,
  season,
  timeOfDay,
}: {
  building: CityBuilding;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
}) {
  const { col, row } = building.position;
  const w = building.width;
  const d = building.depth;
  const plinthH = 7;
  const h = 90; // Majestic 3-story concert venue!

  const geo = useMemo(() => {
    const plinth = boxFaces(col - 0.05, row - 0.05, w + 0.1, d + 0.1, plinthH, 0);
    const f = boxFaces(col, row, w, d * 0.8, h, plinthH);
    const foyer = boxFaces(col + 0.5, row + d * 0.74, w - 1.0, d * 0.32, 36, plinthH);
    const roof = buildPitchedRoof(col, row, w, d * 0.8, plinthH + h, 36, 0.16, 0.24);

    const courses = mkPath();
    addWallCourses(courses, f.D, f.C, 8, h - 4, 8);
    addWallCourses(courses, f.C, f.B, 8, h - 4, 8);

    const corniceL = polyPath(wallQuad(f.D, f.C, 0, 1, h - 4.5, h + 1));
    const corniceR = polyPath(wallQuad(f.C, f.B, 0, 1, h - 4.5, h + 1));
    const marquee = polyPath(wallQuad(foyer.D, foyer.C, 0.08, 0.92, 24, 34));
    const entrance = polyPath(wallQuad(foyer.D, foyer.C, 0.3, 0.7, 0, 24));

    const glass = mkPath();
    const mullions = mkPath();
    const trim = mkPath();
    // 2 tiers of tall concert-hall windows
    for (const [z0, z1] of [[12, 38], [48, 76]] as const) {
      addStructuredWindow(glass, mullions, trim, f.D, f.C, 0.06, 0.2, z0, z1);
      addStructuredWindow(glass, mullions, trim, f.D, f.C, 0.8, 0.94, z0, z1);
      addStructuredWindow(glass, mullions, trim, f.C, f.B, 0.14, 0.44, z0, z1);
      addStructuredWindow(glass, mullions, trim, f.C, f.B, 0.56, 0.86, z0, z1);
    }
    addStructuredWindow(glass, mullions, trim, f.D, f.C, 0.34, 0.66, 48, 76);

    const bulbs: P[] = [];
    for (let i = 0; i < 7; i++) {
      const p = lerp(foyer.D, foyer.C, 0.14 + i * 0.12);
      bulbs.push({ x: p.x, y: p.y - 29 });
    }

    const billboardPt = lerp(roof.rA, roof.rB, 0.5);

    return {
      plinthL: polyPath(plinth.left),
      plinthR: polyPath(plinth.right),
      leftWall: polyPath(f.left),
      rightWall: polyPath(f.right),
      corniceL,
      corniceR,
      foyerL: polyPath(foyer.left),
      foyerR: polyPath(foyer.right),
      foyerTop: polyPath(foyer.top),
      courses: courses.build(),
      marquee,
      entrance,
      glass: glass.build(),
      mullions: mullions.build(),
      trim: trim.build(),
      roof,
      bulbs,
      billboardPt,
    };
  }, [col, row, w, d]);

  const shadow = useMemo(() => dynamicShadowPath(col, row, w, d, timeOfDay, 1.38), [col, row, w, d, timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winPalette = CITY_WINDOW_COLORS[timeOfDay];
  const winColor = timeOfDay === 'day' ? winPalette.glass : winPalette.lit;
  const winter = season === 'winter';

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      <Path path={geo.plinthL} color="#7A6A72" />
      <Path path={geo.plinthR} color="#61535B" />

      <Path path={geo.leftWall} color={shade(building.color, 0.94)} />
      <Path path={geo.rightWall} color={building.accentColor} />
      <Path path={geo.courses} color="#8C6B70" style="stroke" strokeWidth={0.75} opacity={0.35} />
      <Path path={geo.corniceL} color="#F7ECE8" />
      <Path path={geo.corniceR} color="#E6D5CF" />
      <Path path={geo.leftWall} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.rightWall} color={CITY_INK} style="stroke" strokeWidth={1.25} />

      <Path path={geo.roof.backLeft} color={shade(building.roofColor, 0.76)} />
      <Path path={geo.roof.backRight} color={shade(building.roofColor, 0.82)} />
      <Path path={geo.roof.frontLeft} color={shade(building.roofColor, 0.94)} />
      <Path path={geo.roof.frontRight} color={building.roofColor} />
      <Path path={geo.roof.ridges} color={shade(building.roofColor, 0.68)} style="stroke" strokeWidth={1.1} opacity={0.5} />
      <Path path={geo.roof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      <Path path={geo.roof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.25} />
      {winter && <Path path={geo.roof.frontLeft} color="#FFFFFF" opacity={0.76} />}

      <Path path={geo.foyerL} color="#E6C9C4" />
      <Path path={geo.foyerR} color="#CFAEA8" />
      <Path path={geo.foyerTop} color="#5D4268" />
      <Path path={geo.foyerL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Path path={geo.foyerR} color={CITY_INK} style="stroke" strokeWidth={1.15} />
      <Path path={geo.entrance} color="#3E2A40" />
      <Path path={geo.marquee} color="#5D4268" />
      <Path path={geo.marquee} color={CITY_INK} style="stroke" strokeWidth={1.2} />
      {geo.bulbs.map((b, i) => (
        <Group key={`mb-${i}`}>
          {timeOfDay !== 'day' && <Circle cx={b.x} cy={b.y} r={6.5} color="#FFD88A" opacity={0.44} />}
          <Circle cx={b.x} cy={b.y} r={2.2} color={timeOfDay === 'day' ? '#F6E2C8' : '#FFF4B8'} />
        </Group>
      ))}

      <Path path={geo.glass} color={winColor} />
      <Path path={geo.glass} color={CITY_INK} style="stroke" strokeWidth={0.95} />
      <Path path={geo.mullions} color={winPalette.frame} style="stroke" strokeWidth={1.0} />
      <Path path={geo.trim} color="#F7ECE8" />

      <CityBillboard
        x={geo.billboardPt.x}
        y={geo.billboardPt.y}
        icon="music"
        bgColor="#4A3257"
        fgColor="#FFB3C6"
        timeOfDay={timeOfDay}
        scale={1.12}
      />
    </Group>
  );
});

/* ============================================================================
   4. RESIDENTIAL ESTATE — COMPLETELY REDESIGNED GRAND 4-STORY EUROPEAN
      COURTYARD APARTMENT ROW!
      - Zero roads underneath (sits cleanly on its own block col 12..20, row 19..22!)
      - Tall 3 to 4-floor multi-story friend townhouses (94–118px total height!)
      - Rusticated ground-floor stone lobby arcades with striped awnings
      - Wrought-iron Juliet balconies with blooming window flower boxes on floors 2 & 3
      - Alternating steep pitched tiled gables & Parisian slate mansard roofs with dormers
      - Online friends' apartments glow warm gold at dusk & night!
   ============================================================================ */
const ResidentialEstateBuilding = memo(function ResidentialEstateBuilding({
  building,
  season,
  timeOfDay,
  residents,
}: {
  building: CityBuilding;
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
  residents?: CityResident[];
}) {
  const { col, row } = building.position;
  const w = building.width;
  const d = building.depth;

  const friends = useMemo(
    () => (residents ?? []).filter((r) => !r.isCurrentUser),
    [residents],
  );

  // 4 grand wide townhouses (2 tiles wide each), scaling up to 5-6 as friend count grows
  const unitCount = Math.max(4, Math.min(6, friends.length > 0 ? Math.max(4, friends.length) : 4));

  const units = useMemo(() => {
    const unitW = w / unitCount;

    return Array.from({ length: unitCount }, (_, idx) => {
      const friend = friends[idx];
      const seed = friend ? hashString(friend.avatarSeed || friend.id) : idx * 37 + 11;
      const theme = FRIEND_WALL_THEMES[(idx + seed) % FRIEND_WALL_THEMES.length];

      // Grand 3 to 4-story townhouse heights!
      const floors = idx === 1 || idx === 2 ? 4 : 3;
      const lobbyH = 24;
      const upperH = (floors - 1) * 23;
      const totalWallH = lobbyH + upperH;

      const uCol = col + idx * unitW;
      const gap = 0.04;
      const uw = unitW - gap * 2;

      // Ground-floor stone rusticated base + upper stucco/brick townhouse facade
      const groundBase = boxFaces(uCol + gap, row, uw, d, lobbyH, 0);
      const upperBody = boxFaces(uCol + gap, row, uw, d, upperH, lobbyH);

      const courses = mkPath();
      addWallCourses(courses, upperBody.D, upperBody.C, 6, upperH - 3, 7);

      const beltCourse = polyPath(wallQuad(groundBase.D, groundBase.C, 0, 1, lobbyH - 2, lobbyH + 1.5));
      const cornice = polyPath(wallQuad(upperBody.D, upperBody.C, 0, 1, upperH - 3.5, upperH + 1.2));
      const corniceR = polyPath(wallQuad(upperBody.C, upperBody.B, 0, 1, upperH - 3.5, upperH + 1.2));

      // Alternate between steep pitched gable roofs & Parisian slate mansard roofs with dormers!
      const isMansard = idx % 2 === 0;
      const pitchedRoof = !isMansard
        ? buildPitchedRoof(uCol + gap, row, uw, d, totalWallH, 24, 0.12, 0.36)
        : null;
      const mansard = isMansard
        ? boxFaces(uCol + gap + 0.14, row + 0.14, uw - 0.28, d - 0.28, 16, totalWallH)
        : null;
      const dormer = isMansard
        ? boxFaces(uCol + gap + uw * 0.3, row + d - 0.55, uw * 0.4, 0.45, 11, totalWallH + 2)
        : null;
      const chimney = boxFaces(uCol + gap + uw * 0.7, row + 0.25, 0.3, 0.3, 18, totalWallH + 10);

      // Ground-floor lobby entrance door + striped awning
      const door = polyPath(wallQuad(groundBase.D, groundBase.C, 0.34, 0.66, 0, 20));
      const doorFrame = polyPath(wallQuad(groundBase.D, groundBase.C, 0.3, 0.7, 0, 21.5));
      const awning = awningPaths(groundBase.D, groundBase.C, 0.22, 0.78, 21.5, 8.5, 4, 4, -1);

      const litGlass = mkPath();
      const darkGlass = mkPath();
      const mullions = mkPath();
      const trim = mkPath();
      const balconies: { rail: SkPath; flowerPt: P }[] = [];

      // Upper residential floor windows + wrought-iron Juliet balconies with flowers
      for (let fl = 0; fl < floors - 1; fl++) {
        const z0 = 5 + fl * 23;
        const z1 = z0 + 13.5;
        const litA = friend?.online ? true : (seed + fl) % 2 === 0;
        const litB = friend?.online ? true : (seed + fl + 1) % 3 === 0;
        addStructuredWindow(litA ? litGlass : darkGlass, mullions, trim, upperBody.D, upperBody.C, 0.13, 0.43, z0, z1);
        addStructuredWindow(litB ? litGlass : darkGlass, mullions, trim, upperBody.D, upperBody.C, 0.57, 0.87, z0, z1);

        // Add balconies on floors 2 & 3
        if (fl <= 1) {
          const b0 = lerp(upperBody.D, upperBody.C, 0.11);
          const b1 = lerp(upperBody.D, upperBody.C, 0.89);
          const rail = polyPath([
            { x: b0.x, y: b0.y - z0 + 1 },
            { x: b1.x, y: b1.y - z0 + 1 },
            { x: b1.x - 6.5, y: b1.y - z0 + 4.5 },
            { x: b0.x - 6.5, y: b0.y - z0 + 4.5 },
          ]);
          const fMid = lerp(b0, b1, 0.5);
          balconies.push({ rail, flowerPt: { x: fMid.x - 3, y: fMid.y - z0 + 1 } });
        }

        // Side windows on the easternmost townhouse wall
        if (idx === unitCount - 1) {
          addStructuredWindow(litA ? litGlass : darkGlass, mullions, trim, upperBody.C, upperBody.B, 0.16, 0.44, z0, z1);
          addStructuredWindow(litB ? litGlass : darkGlass, mullions, trim, upperBody.C, upperBody.B, 0.56, 0.84, z0, z1);
        }
      }

      if (dormer) {
        addStructuredWindow(litGlass, mullions, trim, dormer.D, dormer.C, 0.2, 0.8, 2, 9);
      }

      return {
        key: friend ? `apt-${friend.id}` : `apt-slot-${idx}`,
        theme,
        groundL: polyPath(groundBase.left),
        groundR: polyPath(groundBase.right),
        upperL: polyPath(upperBody.left),
        upperR: polyPath(upperBody.right),
        beltCourse,
        cornice,
        corniceR,
        courses: courses.build(),
        pitchedRoof,
        mansardL: mansard ? polyPath(mansard.left) : null,
        mansardR: mansard ? polyPath(mansard.right) : null,
        mansardT: mansard ? polyPath(mansard.top) : null,
        dormerL: dormer ? polyPath(dormer.left) : null,
        dormerR: dormer ? polyPath(dormer.right) : null,
        dormerT: dormer ? polyPath(dormer.top) : null,
        chL: polyPath(chimney.left),
        chR: polyPath(chimney.right),
        chT: polyPath(chimney.top),
        door,
        doorFrame,
        awning,
        litGlass: litGlass.build(),
        darkGlass: darkGlass.build(),
        mullions: mullions.build(),
        trim: trim.build(),
        balconies,
      };
    });
  }, [col, row, w, d, unitCount, friends]);

  const shadow = useMemo(() => dynamicShadowPath(col, row, w, d, timeOfDay, 1.5), [col, row, w, d, timeOfDay]);
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const winPalette = CITY_WINDOW_COLORS[timeOfDay];
  const winter = season === 'winter';

  return (
    <Group>
      <Path path={shadow} color={sv.color} opacity={sv.opacity} />
      {units.map((u) => (
        <Group key={u.key}>
          {/* Ground-floor rusticated stone lobby */}
          <Path path={u.groundL} color="#CFC3B2" />
          <Path path={u.groundR} color="#B5A896" />
          <Path path={u.groundL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
          <Path path={u.groundR} color={CITY_INK} style="stroke" strokeWidth={1.15} />

          {/* Tall Multi-Floor Upper Townhouse Facade */}
          <Path path={u.upperL} color={u.theme.wall} />
          <Path path={u.upperR} color={shade(u.theme.wall, 0.87)} />
          <Path path={u.courses} color={shade(u.theme.wall, 0.72)} style="stroke" strokeWidth={0.7} opacity={0.34} />
          <Path path={u.beltCourse} color="#FAF3E8" />
          <Path path={u.cornice} color="#FAF3E8" />
          <Path path={u.corniceR} color="#E6DDD0" />
          <Path path={u.upperL} color={CITY_INK} style="stroke" strokeWidth={1.2} />
          <Path path={u.upperR} color={CITY_INK} style="stroke" strokeWidth={1.2} />

          {/* Lobby Door & Friend-Color Striped Awning */}
          <Path path={u.doorFrame} color="#FAF3E8" />
          <Path path={u.door} color="#543624" />
          <Path path={u.awning.A} color={u.theme.accent} />
          <Path path={u.awning.B} color="#FFF8EE" />
          <Path path={u.awning.A} color={CITY_INK} style="stroke" strokeWidth={0.75} opacity={0.48} />

          {/* Pitched Gable OR Parisian Mansard Roof + Dormer + Chimney */}
          {u.pitchedRoof ? (
            <>
              <Path path={u.pitchedRoof.backLeft} color={shade(u.theme.roof, 0.76)} />
              <Path path={u.pitchedRoof.backRight} color={shade(u.theme.roof, 0.82)} />
              <Path path={u.pitchedRoof.frontLeft} color={u.theme.roof} />
              <Path path={u.pitchedRoof.frontRight} color={shade(u.theme.roof, 0.85)} />
              <Path path={u.pitchedRoof.ridges} color={shade(u.theme.roof, 0.65)} style="stroke" strokeWidth={1.0} opacity={0.48} />
              <Path path={u.pitchedRoof.frontLeft} color={CITY_INK} style="stroke" strokeWidth={1.2} />
              <Path path={u.pitchedRoof.frontRight} color={CITY_INK} style="stroke" strokeWidth={1.2} />
              {winter && <Path path={u.pitchedRoof.frontLeft} color="#FFFFFF" opacity={0.76} />}
            </>
          ) : (
            u.mansardL && u.mansardR && u.mansardT && (
              <>
                <Path path={u.mansardL} color={u.theme.roof} />
                <Path path={u.mansardR} color={shade(u.theme.roof, 0.82)} />
                <Path path={u.mansardT} color={shade(u.theme.roof, 1.12)} />
                <Path path={u.mansardL} color={CITY_INK} style="stroke" strokeWidth={1.15} />
                <Path path={u.mansardR} color={CITY_INK} style="stroke" strokeWidth={1.15} />
                {u.dormerL && u.dormerR && u.dormerT && (
                  <>
                    <Path path={u.dormerL} color="#FAF3E8" />
                    <Path path={u.dormerR} color="#E6DDD0" />
                    <Path path={u.dormerT} color={u.theme.accent} />
                    <Path path={u.dormerL} color={CITY_INK} style="stroke" strokeWidth={0.95} />
                  </>
                )}
                {winter && <Path path={u.mansardT} color="#FFFFFF" opacity={0.82} />}
              </>
            )
          )}

          {/* Brick Chimney */}
          <Path path={u.chL} color="#A64D3C" />
          <Path path={u.chR} color="#823A2C" />
          <Path path={u.chT} color="#59251B" />

          {/* Multi-Floor Framed Sash Windows (warm lit at night!) */}
          <Path path={u.darkGlass} color={winPalette.glass} />
          <Path path={u.litGlass} color={timeOfDay === 'day' ? winPalette.glass : winPalette.lit} />
          <Path path={u.litGlass} color={CITY_INK} style="stroke" strokeWidth={0.85} />
          <Path path={u.darkGlass} color={CITY_INK} style="stroke" strokeWidth={0.85} />
          <Path path={u.mullions} color={winPalette.frame} style="stroke" strokeWidth={0.95} />
          <Path path={u.trim} color="#FAF3E8" />

          {/* Wrought-Iron Juliet Balconies + Blooming Flower Boxes */}
          {u.balconies.map((b, bi) => (
            <Group key={`${u.key}-b-${bi}`}>
              <Path path={b.rail} color="#EFE5D8" />
              <Path path={b.rail} color="#3A3532" style="stroke" strokeWidth={1.2} />
              <Circle cx={b.flowerPt.x - 3} cy={b.flowerPt.y} r={2.2} color="#478C3B" />
              <Circle cx={b.flowerPt.x + 2} cy={b.flowerPt.y} r={2.0} color={u.theme.accent} />
            </Group>
          ))}
        </Group>
      ))}
    </Group>
  );
});

function CityBuildingDetails({ building, season, timeOfDay, residents }: Props) {
  if (building.kind === 'home') {
    return <HomeBuilding building={building} season={season} timeOfDay={timeOfDay} />;
  }
  if (building.kind === 'gym') {
    return <GymBuilding building={building} season={season} timeOfDay={timeOfDay} />;
  }
  if (building.kind === 'music') {
    return <MusicBuilding building={building} season={season} timeOfDay={timeOfDay} />;
  }
  return (
    <ResidentialEstateBuilding
      building={building}
      season={season}
      timeOfDay={timeOfDay}
      residents={residents}
    />
  );
}

export default memo(CityBuildingDetails);
