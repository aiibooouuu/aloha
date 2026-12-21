import { Skia } from '@shopify/react-native-skia';
import type {
  SkPath,
  SkPathBuilder,
} from '@shopify/react-native-skia';

import { CITY_SHADOW_VECTORS } from '../CityConfig';
import { gridToWorld } from '../CityCoordinates';
import { CITY_BUILDINGS } from '../data/cityBuildings';
import type { CityBuilding, CityBuildingKind, CityTimeOfDay } from '../CityTypes';

export type P = { x: number; y: number };

export const g = (col: number, row: number): P => gridToWorld({ col, row });
export const mkPath = (): SkPathBuilder =>
  Skia.PathBuilder.Make();

export function addPoly(path: SkPathBuilder, pts: P[]) {
  if (pts.length === 0) return;

  pts.forEach((p, i) => {
    if (i === 0) {
      path.moveTo(p.x, p.y);
    } else {
      path.lineTo(p.x, p.y);
    }
  });

  path.close();
}

export function polyPath(pts: P[]): SkPath {
  const path = mkPath();
  addPoly(path, pts);
  return path.build();
}

/** Adds a polygon with consistent winding so overlapping pieces merge instead of cancelling. */
export function addPolyCCW(path: SkPathBuilder, pts: P[]) {
  if (pts.length < 3) return;

  let area = 0;

  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    area += p.x * q.y - q.x * p.y;
  });

  addPoly(path, area < 0 ? [...pts].reverse() : pts);
}

export function addOval(
  path: SkPathBuilder,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
) {
  path.addOval(
    Skia.XYWHRect(cx - rx, cy - ry, rx * 2, ry * 2),
  );
}

export function addGridRect(
  path: SkPathBuilder,
  col: number,
  row: number,
  w: number,
  d: number,
) {
  addPolyCCW(path, [
    g(col, row),
    g(col + w, row),
    g(col + w, row + d),
    g(col, row + d),
  ]);
}

export function addLine(path: SkPathBuilder, a: P, b: P) {
  path.moveTo(a.x, a.y);
  path.lineTo(b.x, b.y);
}

export const lerp = (a: P, b: P, t: number): P => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Rectangle on a wall: t0..t1 along a->b, z0..z1 pixels above the ground. */
export function wallQuad(a: P, b: P, t0: number, t1: number, z0: number, z1: number): P[] {
  const p0 = lerp(a, b, t0);
  const p1 = lerp(a, b, t1);
  return [
    { x: p0.x, y: p0.y - z0 },
    { x: p1.x, y: p1.y - z0 },
    { x: p1.x, y: p1.y - z1 },
    { x: p0.x, y: p0.y - z1 },
  ];
}

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (r: number, gr: number, b: number) =>
  `#${((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1)}`;
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));

export function shade(hex: string, f: number): string {
  const [r, gr, b] = rgb(hex);
  return toHex(clamp(r * f), clamp(gr * f), clamp(b * f));
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return toHex(clamp(r1 + (r2 - r1) * t), clamp(g1 + (g2 - g1) * t), clamp(b1 + (b2 - b1) * t));
}

export function rgba(hex: string, alpha: number): string {
  const [r, gr, b] = rgb(hex);
  return `rgba(${r},${gr},${b},${alpha})`;
}

/** Deterministic pseudo-random number in [0,1). */
export const rnd = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export const hashString = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};

/* ----------------------------- Figure-8 Roads ----------------------------- */

/**
 * Collision-free Figure-8 / Twin-Lobe road network.
 * Zero overlap with Your Home, Aloha Gym, Music Center, Community Garden,
 * Aloha Square, or Residential Estate.
 */
export const ROAD_RECTS = [
  // Central Waist Hub (terminates cleanly at the 4 edges of Aloha Square 13..18, 10..14)
  { c0: 15, c1: 17, r0: 0, r1: 10 },  // North Spine
  { c0: 15, c1: 17, r0: 14, r1: 18 }, // South Spine (stops cleanly at r18 before Residential Estate!)
  { c0: 8, c1: 13, r0: 10, r1: 12 },  // West Waist Avenue
  { c0: 18, c1: 25, r0: 10, r1: 12 }, // East Waist Avenue

  // Upper Figure-8 Lobe (Civic, Home, Gym)
  { c0: 2, c1: 17, r0: -2, r1: 0 },   // Upper NW Boulevard
  { c0: 15, c1: 30, r0: 0, r1: 2 },   // Upper NE Boulevard
  { c0: 2, c1: 4, r0: -2, r1: 10 },   // NW Outer Avenue
  { c0: 2, c1: 10, r0: 8, r1: 10 },   // NW Waist Connector
  { c0: 28, c1: 30, r0: 0, r1: 10 },  // NE Outer Avenue (1 full tile east of Gym)
  { c0: 23, c1: 30, r0: 8, r1: 10 },  // NE Waist Connector

  // Lower Figure-8 Lobe (Garden, Market, Music, Residential Estate, University)
  { c0: 8, c1: 10, r0: 10, r1: 23 },  // West-South Avenue (cleanly east of Garden)
  { c0: 23, c1: 25, r0: 10, r1: 25 }, // East-South Avenue (cleanly west of Music)
  { c0: 10, c1: 23, r0: 16, r1: 18 }, // Residential Promenade (cleanly north of Residential Estate)
  { c0: 2, c1: 10, r0: 21, r1: 23 },  // SW Garden Lane (cleanly south of Garden)
  { c0: 8, c1: 25, r0: 23, r1: 25 },  // South Residential Boulevard (cleanly south of Residential Estate)
  { c0: 23, c1: 32, r0: 24, r1: 26 }, // SE University Boulevard
  { c0: 30, c1: 32, r0: 13, r1: 26 }, // SE Outer Avenue (cleanly east of Music & University)
  { c0: 23, c1: 32, r0: 13, r1: 15 }, // East Music Promenade (cleanly north of Music)
];

let roadCells: Set<string> | null = null;
export function getRoadCells(): Set<string> {
  if (roadCells) return roadCells;
  roadCells = new Set<string>();
  ROAD_RECTS.forEach((r) => {
    for (let c = r.c0; c < r.c1; c++) {
      for (let rw = r.r0; rw < r.r1; rw++) {
        roadCells!.add(`${c},${rw}`);
      }
    }
  });
  return roadCells;
}

export const isRoad = (c: number, r: number) => getRoadCells().has(`${c},${r}`);

/**
 * Signed organic distance outside the Figure-8 town footprint (0 = inside playable town).
 * Pinches inward at the West & East waists to create a distinct twin-lobe valley town!
 */
export function figure8Clearance(col: number, row: number): number {
  // Playable town is the union of 3 organic lobes:
  // 1. Upper Civic & Home Lobe (NW+NE)
  // 2. NE Splash Lake Botanical Cove
  // 3. Lower Garden, Residential & University Lobe
  const lobes: [number, number, number, number][] = [
    [1.4, -2.6, 30.6, 10.6],  // Upper lobe
    [29.6, 0.4, 36.2, 9.6],   // NE Splash Lake cove
    [1.4, 11.2, 10.4, 26.8],  // Lower-West Garden & Windmill lobe
    [8.0, 10.0, 32.8, 26.8],  // Lower-Center & SE Residential/University lobe
  ];

  let minDist = 999;
  for (const [c0, r0, c1, r1] of lobes) {
    const dx = Math.max(0, c0 - col, col - c1);
    const dy = Math.max(0, r0 - row, row - r1);
    const d = Math.hypot(dx, dy);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

/** True if the tile centre is on a road or inside (margin-expanded) building footprint. */
export function isBlocked(col: number, row: number, margin = 0): boolean {
  if (isRoad(Math.floor(col), Math.floor(row))) return true;
  const cx = col + 0.5;
  const cy = row + 0.5;
  return CITY_BUILDINGS.some(
    (b) =>
      cx >= b.position.col - margin &&
      cx <= b.position.col + b.width + margin &&
      cy >= b.position.row - margin &&
      cy <= b.position.row + b.depth + margin,
  );
}

/** True if a fractional grid point lies on a road (with optional tile margin). */
export function isNearRoad(col: number, row: number, margin = 0.45): boolean {
  return ROAD_RECTS.some(
    (r) =>
      col >= r.c0 - margin &&
      col <= r.c1 + margin &&
      row >= r.r0 - margin &&
      row <= r.r1 + margin,
  );
}

export function getBuildingByKind(kind: CityBuildingKind): CityBuilding | undefined {
  return CITY_BUILDINGS.find((b) => b.kind === kind);
}

/* ------------------------------ architecture ----------------------------- */

export function boxFaces(col: number, row: number, w: number, d: number, h: number, baseZ = 0) {
  const lift = (p: P, z: number): P => ({ x: p.x, y: p.y - z });
  const A0 = g(col, row);
  const B0 = g(col + w, row);
  const C0 = g(col + w, row + d);
  const D0 = g(col, row + d);
  const A = lift(A0, baseZ);
  const B = lift(B0, baseZ);
  const C = lift(C0, baseZ);
  const D = lift(D0, baseZ);
  const At = lift(A0, baseZ + h);
  const Bt = lift(B0, baseZ + h);
  const Ct = lift(C0, baseZ + h);
  const Dt = lift(D0, baseZ + h);
  return {
    A,
    B,
    C,
    D,
    At,
    Bt,
    Ct,
    Dt,
    left: [D, C, Ct, Dt],
    right: [C, B, Bt, Ct],
    top: [At, Bt, Ct, Dt],
  };
}

/** Dynamic directional ground shadow polygon shifted by time-of-day sun angle. */
export function dynamicShadowPath(
  col: number,
  row: number,
  w: number,
  d: number,
  timeOfDay: CityTimeOfDay,
  heightScale = 1,
): SkPath {
  const sv = CITY_SHADOW_VECTORS[timeOfDay];
  const ox = sv.offsetX * heightScale;
  const oy = sv.offsetY * heightScale;
  const corners = [g(col, row), g(col + w, row), g(col + w, row + d), g(col, row + d)];
  return polyPath(corners.map((p) => ({ x: p.x + ox, y: p.y + oy })));
}

/** Builds a properly overhanging hipped/pitched roof sitting above a box footprint. */
export function buildPitchedRoof(
  col: number,
  row: number,
  w: number,
  d: number,
  eaveZ: number,
  peakH: number,
  overhang = 0.14,
  ridgeRatio = 0.36,
) {
  const lift = (p: P, z: number): P => ({ x: p.x, y: p.y - z });
  const A = lift(g(col - overhang, row - overhang), eaveZ);
  const B = lift(g(col + w + overhang, row - overhang), eaveZ);
  const C = lift(g(col + w + overhang, row + d + overhang), eaveZ);
  const D = lift(g(col - overhang, row + d + overhang), eaveZ);
  const mid: P = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
  const rA0 = lerp(mid, lerp(A, D, 0.5), ridgeRatio);
  const rB0 = lerp(mid, lerp(B, C, 0.5), ridgeRatio);
  const rA: P = { x: rA0.x, y: rA0.y - peakH };
  const rB: P = { x: rB0.x, y: rB0.y - peakH };

  const ridges = mkPath();
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    addLine(ridges, lerp(D, rA, t), lerp(C, rB, t));
  }

  return {
    backLeft: polyPath([A, D, rA]),
    backRight: polyPath([A, B, rB, rA]),
    frontLeft: polyPath([D, C, rB, rA]),
    frontRight: polyPath([C, B, rB]),
    ridgeLine: polyPath([rA, rB]),
    ridges: ridges.build(),
    rA,
    rB,
    eaves: { A, B, C, D },
  };
}

/** Adds a structured architectural window (glass + mullion cross + stone sill & header lintel). */
export function addStructuredWindow(
  glassPath: SkPathBuilder,
  mullionPath: SkPathBuilder,
  trimPath: SkPathBuilder,
  a: P,
  b: P,
  t0: number,
  t1: number,
  z0: number,
  z1: number,
) {
  addPoly(glassPath, wallQuad(a, b, t0, t1, z0, z1));
  const tm = (t0 + t1) / 2;
  const zm = (z0 + z1) / 2;
  const p0 = lerp(a, b, t0);
  const p1 = lerp(a, b, t1);
  const pm = lerp(a, b, tm);
  addLine(mullionPath, { x: pm.x, y: pm.y - z0 }, { x: pm.x, y: pm.y - z1 });
  addLine(mullionPath, { x: p0.x, y: p0.y - zm }, { x: p1.x, y: p1.y - zm });
  addPoly(trimPath, wallQuad(a, b, Math.max(0, t0 - 0.02), Math.min(1, t1 + 0.02), z0 - 2.3, z0));
  addPoly(trimPath, wallQuad(a, b, Math.max(0, t0 - 0.015), Math.min(1, t1 + 0.015), z1, z1 + 1.8));
}

/** Adds clean horizontal masonry / clapboard siding lines along a wall. */
export function addWallCourses(path: SkPathBuilder, a: P, b: P, zStart: number, zEnd: number, step = 6.5) {
  for (let z = zStart; z < zEnd; z += step) {
    addLine(path, { x: a.x, y: a.y - z }, { x: b.x, y: b.y - z });
  }
}

/** Striped awning on a wall. sign=-1 for the left (south-west) wall, +1 for the right wall. */
export function awningPaths(
  a: P,
  b: P,
  t0: number,
  t1: number,
  z: number,
  out: number,
  drop: number,
  n: number,
  sign: -1 | 1,
) {
  const A = mkPath();
  const B = mkPath();
  const dx = sign * 0.89 * out;
  const dy = 0.44 * out;
  for (let k = 0; k < n; k++) {
    const ta = t0 + ((t1 - t0) * k) / n;
    const tb = t0 + ((t1 - t0) * (k + 1)) / n;
    const pa = lerp(a, b, ta);
    const pb = lerp(a, b, tb);
    addPoly(k % 2 === 0 ? A : B, [
      { x: pa.x, y: pa.y - z },
      { x: pb.x, y: pb.y - z },
      { x: pb.x + dx, y: pb.y - z + dy + drop },
      { x: pa.x + dx, y: pa.y - z + dy + drop },
    ]);
  }
  return {
    A: A.build(),
    B: B.build(),
  };
}
