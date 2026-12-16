import React, { memo, useCallback, useMemo } from 'react';
import { useDerivedValue } from 'react-native-reanimated';
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  Canvas,
  Circle,
  DashPathEffect,
  Fill,
  Group,
  LinearGradient,
  Oval,
  Path,
  Rect,
  Skia,
  vec,
} from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import {
  CITY_BUILDING_SHADOW,
  CITY_PALETTES,
} from '../CityConfig';
import {
  CITY_GRID,
  gridToWorld,
  worldToGrid,
} from '../CityCoordinates';
import { CITY_BUILDINGS } from '../data/cityBuildings';
import { useCityCameraContext } from '../hooks/useCityCamera';
import { getBaseView } from '../CityViewport';
import type {
  CityBuilding,
  CitySeason,
  CityTimeOfDay,
} from '../CityTypes';

type P = { x: number; y: number };

type Props = {
  season?: CitySeason;
  timeOfDay?: CityTimeOfDay;
  onBuildingPress?: (building: CityBuilding) => void;
  onMapPress?: () => void;
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const g = (col: number, row: number): P => gridToWorld({ col, row });

function addPoly(path: SkPath, pts: P[]) {
  pts.forEach((p, i) => (i === 0 ? path.moveTo(p.x, p.y) : path.lineTo(p.x, p.y)));
  path.close();
}

function polyPath(pts: P[]): SkPath {
  const path = Skia.Path.Make();
  addPoly(path, pts);
  return path;
}

const lerp = (a: P, b: P, t: number): P => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

/** Rectangle on a wall: t0..t1 along a->b, z0..z1 pixels above ground. */
function wallQuad(a: P, b: P, t0: number, t1: number, z0: number, z1: number): P[] {
  const p0 = lerp(a, b, t0);
  const p1 = lerp(a, b, t1);
  return [
    { x: p0.x, y: p0.y - z0 },
    { x: p1.x, y: p1.y - z0 },
    { x: p1.x, y: p1.y - z1 },
    { x: p0.x, y: p0.y - z1 },
  ];
}

function shade(hex: string, factor: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * factor)));
  const r = c((n >> 16) & 255);
  const gr = c((n >> 8) & 255);
  const b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (gr << 8) | b).toString(16).slice(1)}`;
}

const rnd = (n: number) => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/* ------------------------------------------------------------------ */
/* Static geometry (built once, reused across renders)                 */
/* ------------------------------------------------------------------ */

const ROAD_RECTS = [
  { c0: 3, c1: 29, r0: 10, r1: 12 }, // east-west avenue
  { c0: 15, c1: 17, r0: 2, r1: 22 }, // north-south avenue
  { c0: 7, c1: 9, r0: 10, r1: 18 }, // western connection
  { c0: 23, c1: 25, r0: 10, r1: 20 }, // eastern connection
];

// [colA, rowA, colB, rowB] centre-line segments, broken at intersections.
const CENTERLINES: [number, number, number, number][] = [
  [3, 11, 7, 11], [9, 11, 15, 11], [17, 11, 23, 11], [25, 11, 29, 11],
  [16, 2, 16, 10], [16, 12, 16, 22],
  [8, 12, 8, 18],
  [24, 12, 24, 20],
];

const MOUNTAINS_FAR = `M -1800 250 L -1580 -170 L -1370 80 L -1100 -330 L -850 100 L -600 -190 L -350 120 L -80 -290 L 180 90 L 430 -230 L 700 110 L 970 -280 L 1230 90 L 1510 -190 L 1800 160 L 2000 260 L 2000 700 L -1800 700 Z`;
const HILLS = `M -1800 480 Q -1300 170 -800 430 Q -300 170 180 420 Q 650 180 1100 420 Q 1550 210 2000 460 L 2000 900 L -1800 900 Z`;
const TREELINE = `M -1800 510 Q -1400 390 -1000 500 Q -500 360 0 500 Q 500 390 1000 500 Q 1500 380 2000 520 L 2000 760 L -1800 760 Z`;

type StaticGeometry = {
  grass: [SkPath, SkPath, SkPath];
  skirtLeft: SkPath;
  skirtRight: SkPath;
  outline: SkPath;
  roadFill: SkPath;
  roadCurb: SkPath;
  centerlines: SkPath;
  far: SkPath;
  hills: SkPath;
  treeline: SkPath;
};

let staticCache: StaticGeometry | null = null;

function getStatic(): StaticGeometry {
  if (staticCache) return staticCache;

  const grass: [SkPath, SkPath, SkPath] = [
    Skia.Path.Make(), Skia.Path.Make(), Skia.Path.Make(),
  ];
  for (let col = 0; col < CITY_GRID.columns; col++) {
    for (let row = 0; row < CITY_GRID.rows; row++) {
      const idx = (col * 31 + row * 17 + col * row) % 3;
      addPoly(grass[idx], [g(col, row), g(col + 1, row), g(col + 1, row + 1), g(col, row + 1)]);
    }
  }

  const N = g(0, 0);
  const E = g(CITY_GRID.columns, 0);
  const S = g(CITY_GRID.columns, CITY_GRID.rows);
  const W = g(0, CITY_GRID.rows);
  const drop = 26;
  const down = (p: P): P => ({ x: p.x, y: p.y + drop });

  const roadCells = new Set<string>();
  ROAD_RECTS.forEach((r) => {
    for (let c = r.c0; c < r.c1; c++) for (let rw = r.r0; rw < r.r1; rw++) roadCells.add(`${c},${rw}`);
  });
  const has = (c: number, r: number) => roadCells.has(`${c},${r}`);

  const roadFill = Skia.Path.Make();
  const roadCurb = Skia.Path.Make();
  roadCells.forEach((key) => {
    const [c, r] = key.split(',').map(Number);
    const T = g(c, r), R = g(c + 1, r), B = g(c + 1, r + 1), L = g(c, r + 1);
    addPoly(roadFill, [T, R, B, L]);
    if (!has(c, r - 1)) { roadCurb.moveTo(T.x, T.y); roadCurb.lineTo(R.x, R.y); }
    if (!has(c + 1, r)) { roadCurb.moveTo(R.x, R.y); roadCurb.lineTo(B.x, B.y); }
    if (!has(c, r + 1)) { roadCurb.moveTo(B.x, B.y); roadCurb.lineTo(L.x, L.y); }
    if (!has(c - 1, r)) { roadCurb.moveTo(L.x, L.y); roadCurb.lineTo(T.x, T.y); }
  });

  const centerlines = Skia.Path.Make();
  CENTERLINES.forEach(([ca, ra, cb, rb]) => {
    const a = g(ca, ra), b = g(cb, rb);
    centerlines.moveTo(a.x, a.y);
    centerlines.lineTo(b.x, b.y);
  });

  staticCache = {
    grass,
    skirtLeft: polyPath([W, S, down(S), down(W)]),
    skirtRight: polyPath([S, E, down(E), down(S)]),
    outline: polyPath([N, E, S, W]),
    roadFill,
    roadCurb,
    centerlines,
    far: Skia.Path.MakeFromSVGString(MOUNTAINS_FAR) ?? Skia.Path.Make(),
    hills: Skia.Path.MakeFromSVGString(HILLS) ?? Skia.Path.Make(),
    treeline: Skia.Path.MakeFromSVGString(TREELINE) ?? Skia.Path.Make(),
  };
  return staticCache;
}

/* ------------------------------------------------------------------ */
/* Decorations                                                         */
/* ------------------------------------------------------------------ */

type Decor = { id: string; type: 'tree' | 'bench' | 'lamp'; col: number; row: number; scale?: number };

const DECORATIONS: Decor[] = [
  { id: 't1', type: 'tree', col: 2, row: 13, scale: 1.15 },
  { id: 't2', type: 'tree', col: 7, row: 14, scale: 0.9 },
  { id: 't3', type: 'tree', col: 2, row: 19, scale: 1.1 },
  { id: 't4', type: 'tree', col: 7, row: 20, scale: 0.85 },
  { id: 't5', type: 'tree', col: 10, row: 3, scale: 0.9 },
  { id: 't6', type: 'tree', col: 17, row: 3, scale: 1.1 },
  { id: 't7', type: 'tree', col: 20, row: 6, scale: 0.9 },
  { id: 't8', type: 'tree', col: 29, row: 10, scale: 1.1 },
  { id: 't9', type: 'tree', col: 28, row: 20, scale: 0.95 },
  { id: 't10', type: 'tree', col: 11, row: 8, scale: 0.75 },
  { id: 't11', type: 'tree', col: 19, row: 11, scale: 0.8 },
  { id: 'b1', type: 'bench', col: 11, row: 12 },
  { id: 'b2', type: 'bench', col: 19, row: 13 },
  { id: 'b3', type: 'bench', col: 4, row: 17 },
  { id: 'l1', type: 'lamp', col: 10, row: 10 },
  { id: 'l2', type: 'lamp', col: 20, row: 10 },
  { id: 'l3', type: 'lamp', col: 15, row: 16 },
  { id: 'l4', type: 'lamp', col: 8, row: 7 },
  { id: 'l5', type: 'lamp', col: 25, row: 13 },
];

const TreeNode = memo(function TreeNode({ d, leaf, snow }: { d: Decor; leaf: string; snow: boolean }) {
  const p = g(d.col, d.row);
  const s = d.scale ?? 1;
  return (
    <Group>
      <Oval x={p.x - 16 * s} y={p.y - 4 * s} width={36 * s} height={16 * s} color="#344A31" opacity={0.14} />
      <Rect x={p.x - 3 * s} y={p.y - 24 * s} width={6 * s} height={26 * s} color="#866047" />
      <Circle cx={p.x} cy={p.y - 36 * s} r={15 * s} color={leaf} />
      <Circle cx={p.x - 9 * s} cy={p.y - 29 * s} r={10 * s} color={shade(leaf, 1.18)} />
      <Circle cx={p.x + 9 * s} cy={p.y - 29 * s} r={10 * s} color={shade(leaf, 0.86)} />
      <Circle cx={p.x - 4 * s} cy={p.y - 42 * s} r={5 * s} color="#FFFFFF" opacity={snow ? 0.7 : 0.25} />
    </Group>
  );
});

const BenchNode = memo(function BenchNode({ d }: { d: Decor }) {
  const p = g(d.col, d.row);
  const seat = useMemo(
    () => polyPath([
      { x: p.x - 13, y: p.y - 8 }, { x: p.x + 13, y: p.y + 5 },
      { x: p.x + 13, y: p.y + 10 }, { x: p.x - 13, y: p.y - 3 },
    ]),
    [p.x, p.y],
  );
  return (
    <Group>
      <Rect x={p.x - 9.5} y={p.y + 1} width={3} height={11} color="#644632" />
      <Rect x={p.x + 6.5} y={p.y + 8} width={3} height={11} color="#644632" />
      <Path path={seat} color="#986C4E" />
    </Group>
  );
});

const LampNode = memo(function LampNode({ d, lit }: { d: Decor; lit: boolean }) {
  const p = g(d.col, d.row);
  return (
    <Group>
      <Rect x={p.x - 1.5} y={p.y - 37} width={3} height={37} color="#59483A" />
      {lit && <Circle cx={p.x} cy={p.y - 40} r={20} color="#F8DB91" opacity={0.3} />}
      <Circle cx={p.x} cy={p.y - 40} r={5} color={lit ? '#FFEAB0' : '#F8DB91'} />
    </Group>
  );
});

/* ------------------------------------------------------------------ */
/* Buildings                                                           */
/* ------------------------------------------------------------------ */

const FLAT_KINDS = new Set(['garden', 'square']);
const WINDOW_COLORS: Record<CityTimeOfDay, string> = {
  day: '#A8D2D5',
  sunset: '#F6D58E',
  night: '#FFD98A',
};

const Prism = memo(function Prism({
  b, season, timeOfDay,
}: { b: CityBuilding; season: CitySeason; timeOfDay: CityTimeOfDay }) {
  const shapes = useMemo(() => {
    const { col, row } = b.position;
    const w = b.width;
    const d = b.depth;
    const h = b.height * 22;
    const A = g(col, row), B = g(col + w, row), C = g(col + w, row + d), D = g(col, row + d);
    const up = (p: P): P => ({ x: p.x, y: p.y - h });
    const At = up(A), Bt = up(B), Ct = up(C), Dt = up(D);
    const mid: P = { x: (At.x + Ct.x) / 2, y: (At.y + Ct.y) / 2 };

    const sh = CITY_BUILDING_SHADOW;
    const shadow = polyPath([A, B, C, D].map((p) => ({ x: p.x + sh.offsetX, y: p.y + sh.offsetY })));
    const leftWall = polyPath([D, C, Ct, Dt]);
    const rightWall = polyPath([C, B, Bt, Ct]);

    const hip = b.kind === 'home' || b.kind === 'music';
    const apex: P = { x: mid.x, y: mid.y - (b.kind === 'music' ? 32 : 26) };
    const roofBack = hip ? [polyPath([At, Dt, apex]), polyPath([At, Bt, apex])] : [];
    const roofLeft = hip ? polyPath([Dt, Ct, apex]) : null;
    const roofRight = hip ? polyPath([Ct, Bt, apex]) : null;
    const roofFlat = hip ? null : polyPath([At, Bt, Ct, Dt]);

    // windows + door
    const floors = Math.max(1, Math.floor(h / 30));
    const colsL = Math.max(1, Math.round(w));
    const colsR = Math.max(1, Math.round(d));
    const windows: SkPath[] = [];
    let door: SkPath | null = null;
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < colsL; i++) {
        const t0 = (i + 0.25) / colsL, t1 = (i + 0.75) / colsL;
        if (f === 0 && i === Math.floor(colsL / 2)) {
          door = polyPath(wallQuad(D, C, t0 + 0.05, t1 - 0.05, 0, 24));
        } else {
          windows.push(polyPath(wallQuad(D, C, t0, t1, 12 + f * 28, 26 + f * 28)));
        }
      }
      for (let i = 0; i < colsR; i++) {
        const t0 = (i + 0.25) / colsR, t1 = (i + 0.75) / colsR;
        windows.push(polyPath(wallQuad(C, B, t0, t1, 12 + f * 28, 26 + f * 28)));
      }
    }

    const edge = hip ? null : polyPath([
      lerp(At, mid, 0.12), lerp(Bt, mid, 0.12), lerp(Ct, mid, 0.12), lerp(Dt, mid, 0.12),
    ]);

    return { shadow, leftWall, rightWall, roofBack, roofLeft, roofRight, roofFlat, edge, windows, door, mid, h, Dt, Ct, D, C };
  }, [b]);

  const winter = season === 'winter';
  const win = WINDOW_COLORS[timeOfDay];
  const sh = CITY_BUILDING_SHADOW;

  return (
    <Group>
      <Path path={shapes.shadow} color={sh.color} opacity={sh.opacity} />
      <Path path={shapes.leftWall} color={shade(b.color, 0.88)} />
      <Path path={shapes.rightWall} color={b.accentColor} />
      {shapes.windows.map((w, i) => (
        <Path key={i} path={w} color={win} />
      ))}
      {shapes.door && <Path path={shapes.door} color="#78513C" />}

      {shapes.roofBack.map((p, i) => (
        <Path key={`rb${i}`} path={p} color={shade(b.roofColor, 0.8)} />
      ))}
      {shapes.roofLeft && <Path path={shapes.roofLeft} color={shade(b.roofColor, 0.9)} />}
      {shapes.roofRight && <Path path={shapes.roofRight} color={b.roofColor} />}
      {shapes.roofFlat && <Path path={shapes.roofFlat} color={b.roofColor} />}
      {shapes.edge && <Path path={shapes.edge} color={shade(b.roofColor, 1.12)} style="stroke" strokeWidth={2} />}
      {winter && shapes.roofLeft && <Path path={shapes.roofLeft} color="#FFFFFF" opacity={0.75} />}
      {winter && shapes.roofRight && <Path path={shapes.roofRight} color="#FFFFFF" opacity={0.75} />}
      {winter && shapes.roofFlat && <Path path={shapes.roofFlat} color="#FFFFFF" opacity={0.8} />}

      {b.kind === 'gym' && (
        <Group>
          <Rect x={shapes.mid.x - 18} y={shapes.mid.y - 2} width={36} height={4} color="#3A3A3A" />
          <Circle cx={shapes.mid.x - 20} cy={shapes.mid.y} r={7} color="#E4572E" />
          <Circle cx={shapes.mid.x + 20} cy={shapes.mid.y} r={7} color="#E4572E" />
        </Group>
      )}
      {b.kind === 'music' && (
        <Group>
          <Circle
            cx={(shapes.D.x + shapes.C.x) / 2}
            cy={(shapes.D.y + shapes.C.y) / 2 - shapes.h + 14}
            r={9}
            color="#3B2A3A"
          />
          <Circle
            cx={(shapes.D.x + shapes.C.x) / 2}
            cy={(shapes.D.y + shapes.C.y) / 2 - shapes.h + 14}
            r={3}
            color="#F0D2C2"
          />
        </Group>
      )}
    </Group>
  );
});

const FlatLandmark = memo(function FlatLandmark({
  b, season,
}: { b: CityBuilding; season: CitySeason }) {
  const palette = CITY_PALETTES[season];
  const { col, row } = b.position;
  const w = b.width;
  const d = b.depth;

  const geo = useMemo(() => {
    const foot = polyPath([g(col, row), g(col + w, row), g(col + w, row + d), g(col, row + d)]);
    const inset = polyPath([
      g(col + 0.25, row + 0.25), g(col + w - 0.25, row + 0.25),
      g(col + w - 0.25, row + d - 0.25), g(col + 0.25, row + d - 0.25),
    ]);
    const centre = g(col + w / 2, row + d / 2);
    const pond = g(col + w * 0.65, row + d * 0.35);
    const flowers: { x: number; y: number; c: string }[] = [];
    const colors = ['#F28FA5', '#F6D365', '#FFFFFF', '#B79CED'];
    for (let i = 0; i < 18; i++) {
      const fc = rnd(i + col * 3) * w;
      const fr = rnd(i * 7 + row) * d;
      const inPond = fc > w * 0.4 && fc < w * 0.9 && fr > d * 0.1 && fr < d * 0.6;
      if (inPond || fc < 0.3 || fr < 0.3 || fc > w - 0.3 || fr > d - 0.3) continue;
      const p = g(col + fc, row + fr);
      flowers.push({ x: p.x, y: p.y, c: colors[i % colors.length] });
    }
    return { foot, inset, centre, pond, flowers };
  }, [col, row, w, d]);

  if (b.kind === 'square') {
    return (
      <Group>
        <Path path={geo.foot} color={b.color} />
        <Path path={geo.inset} color={b.accentColor} opacity={0.85} />
        <Path path={geo.foot} color={b.roofColor} style="stroke" strokeWidth={2} />
        <Oval x={geo.centre.x - 46} y={geo.centre.y - 23} width={92} height={46} color="#C3A77E" />
        <Oval x={geo.centre.x - 37} y={geo.centre.y - 19} width={74} height={36} color={palette.water} />
        <Circle cx={geo.centre.x} cy={geo.centre.y - 14} r={6} color="#FFFFFF" opacity={0.85} />
      </Group>
    );
  }

  return (
    <Group>
      <Path path={geo.foot} color={b.color} />
      <Path path={geo.foot} color={b.roofColor} style="stroke" strokeWidth={2} />
      <Oval x={geo.pond.x - 44} y={geo.pond.y - 22} width={88} height={44} color={palette.water} />
      <Oval x={geo.pond.x - 30} y={geo.pond.y - 14} width={36} height={14} color="#FFFFFF" opacity={0.22} />
      {(season === 'summer' || season === 'monsoon') &&
        geo.flowers.map((f, i) => <Circle key={i} cx={f.x} cy={f.y} r={3} color={f.c} />)}
    </Group>
  );
});

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

function hitBuilding(world: P): CityBuilding | undefined {
  const ordered = [...CITY_BUILDINGS]
    .filter((b) => b.interactive)
    .sort(
      (a, b) =>
        b.position.col + b.width + b.position.row + b.depth -
        (a.position.col + a.width + a.position.row + a.depth),
    );
  for (const b of ordered) {
    const h = b.height * 22;
    for (const lift of [0, h * 0.5, h]) {
      const gp = worldToGrid({ x: world.x, y: world.y + lift });
      if (
        gp.col >= b.position.col && gp.col <= b.position.col + b.width &&
        gp.row >= b.position.row && gp.row <= b.position.row + b.depth
      ) {
        return b;
      }
    }
  }
  return undefined;
}

function CityLandscape({ season = 'summer', timeOfDay = 'day', onBuildingPress, onMapPress }: Props) {
  const { tx, ty, scale, size, centerOn } = useCityCameraContext();
  const palette = CITY_PALETTES[season];
  const geo = getStatic();

  // Base view fits the whole city; the camera (shared values) is applied on top.
  const view = useMemo(() => getBaseView(size.width, size.height), [size.width, size.height]);

  const transform = useDerivedValue(
    () => [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
      { translateX: view.tx },
      { translateY: view.ty },
      { scale: view.scale },
    ],
    [view.tx, view.ty, view.scale],
  );

  const onPress = useCallback(
    (e: GestureResponderEvent) => {
      if (size.width === 0) return;
      const { locationX, locationY } = e.nativeEvent;
      const cs = scale.value;
      const bx = (locationX - tx.value) / cs;
      const by = (locationY - ty.value) / cs;
      const hit = hitBuilding({
        x: (bx - view.tx) / view.scale,
        y: (by - view.ty) / view.scale,
      });
      if (!hit) {
        onMapPress?.();
        return;
      }
      // Centre the camera on the tapped landmark, then notify.
      const centre = gridToWorld({
        col: hit.position.col + hit.width / 2,
        row: hit.position.row + hit.depth / 2,
      });
      centerOn({ x: centre.x, y: centre.y - (hit.height * 22) / 2 }, Math.max(cs, 1.6));
      onBuildingPress?.(hit);
    },
    [onBuildingPress, onMapPress, centerOn, size.width, scale, tx, ty, view],
  );

  const lampsLit = timeOfDay !== 'day';
  const snow = season === 'winter';

  const items = useMemo(() => {
    const tall = CITY_BUILDINGS.filter((b) => !FLAT_KINDS.has(b.kind)).map((b) => ({
      key: b.id,
      depth: b.position.col + b.width + b.position.row + b.depth,
      node: <Prism b={b} season={season} timeOfDay={timeOfDay} />,
    }));
    const decor = DECORATIONS.map((d) => ({
      key: d.id,
      depth: d.col + d.row,
      node:
        d.type === 'tree' ? <TreeNode d={d} leaf={palette.leaf} snow={snow} />
        : d.type === 'bench' ? <BenchNode d={d} />
        : <LampNode d={d} lit={lampsLit} />,
    }));
    return [...tall, ...decor].sort((a, b) => a.depth - b.depth);
  }, [season, timeOfDay, palette.leaf, snow, lampsLit]);

  const flats = CITY_BUILDINGS.filter((b) => FLAT_KINDS.has(b.kind));

  return (
    <View style={styles.container}>
      {size.width > 0 && (
        <Pressable style={StyleSheet.absoluteFill} onPress={onPress}>
          <Canvas style={styles.canvas}>
            <Fill>
              <LinearGradient start={vec(0, 0)} end={vec(0, size.height)} colors={[palette.sky, '#F2EFE2']} />
            </Fill>

            <Group transform={transform}>
              {/* Backdrop */}
              <Circle cx={100} cy={-230} r={62} color="#FFF0C6" opacity={0.14} />
              <Circle cx={100} cy={-230} r={46} color="#FFF0C6" opacity={0.9} />
              <Path path={geo.far} opacity={0.88}>
                <LinearGradient start={vec(0, -330)} end={vec(0, 260)} colors={['#829EB0', '#A6BCA9']} />
              </Path>
              <Path path={geo.hills}>
                <LinearGradient start={vec(0, 170)} end={vec(0, 900)} colors={['#668A83', palette.grassDark]} />
              </Path>
              <Path path={geo.treeline}>
                <LinearGradient start={vec(0, 380)} end={vec(0, 760)} colors={['rgba(99,136,106,0.4)', 'rgba(99,136,106,0)']} />
              </Path>
              <Rect x={-3000} y={860} width={6000} height={3000} color={palette.grassDark} />

              {/* Terrain */}
              <Path path={geo.skirtLeft} color={shade(palette.grassDark, 0.82)} />
              <Path path={geo.skirtRight} color={shade(palette.grassDark, 0.92)} />
              <Path path={geo.grass[0]} color={palette.grass[0]} />
              <Path path={geo.grass[1]} color={palette.grass[1]} />
              <Path path={geo.grass[2]} color={palette.grass[2]} />
              <Path path={geo.outline} color={palette.grassDark} style="stroke" strokeWidth={2} />

              {/* Roads */}
              <Path path={geo.roadFill} color={palette.road} />
              <Path path={geo.roadCurb} color="#D7D0B8" style="stroke" strokeWidth={3} strokeJoin="round" />
              <Path path={geo.centerlines} color={palette.roadLine} style="stroke" strokeWidth={2} strokeCap="round" opacity={0.9}>
                <DashPathEffect intervals={[8, 9]} />
              </Path>

              {/* Flat landmarks (garden, square) */}
              {flats.map((b) => (
                <FlatLandmark key={b.id} b={b} season={season} />
              ))}

              {/* Depth-sorted buildings and props */}
              {items.map((it) => (
                <Group key={it.key}>{it.node}</Group>
              ))}
            </Group>

            {timeOfDay === 'sunset' && <Fill color="#FF9A5A" opacity={0.12} />}
            {timeOfDay === 'night' && <Fill color="#14204A" opacity={0.36} />}
          </Canvas>
        </Pressable>
      )}
    </View>
  );
}

export default memo(CityLandscape);

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', overflow: 'hidden' },
  canvas: { flex: 1 },
});