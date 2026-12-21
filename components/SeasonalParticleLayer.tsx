import React, { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import {
Canvas,
Group,
Line,
Path,
Rect,
Skia,
type SkPath,
} from '@shopify/react-native-skia';
import {
type SharedValue,
useDerivedValue,
useFrameCallback,
useSharedValue,
} from 'react-native-reanimated';

type ParticleKind = 'petal' | 'sun' | 'leaf' | 'rain' | 'snow';

type Props = {
  kind: ParticleKind;
  colors: readonly string[];
  active: boolean;
  density?: number;
  subtle?: boolean;
};
type PixelName = 'petal' | 'blossom' | 'maple' | 'drop';
type VectorName = 'puffball' | 'crystalA' | 'crystalB' | 'snowball';
type ArtName = PixelName | VectorName;

type ParticleSpec = {
x: number;
y: number;
size: number;
speed: number;
drift: number;
phase: number;
spin: number;
wind: number;
rank: number;
art: ArtName;
};

/* -------------------------------------------------------------------------- */
/*  Pixel sprites (petals, maple, droplets)                                   */
/*  '#' = body (season palette colour), 'o' = accent, '.' = empty            */
/* -------------------------------------------------------------------------- */

const PIXEL_SPRITES: Record<PixelName, string[]> = {
// Heart-tipped sakura petal with a centre vein.
petal: [
    '.##...##.',
    '####.####',
    '#########',
    '#########',
    '.#######.',
    '.###o###.',
    '..##o##..',
    '...#o#...',
    '....o....',
],
blossom: [
    '..##.##..',
    '.#######.',
    '#########',
    '##.ooo.##',
    '#########',
    '.#######.',
    '..##.##..',
],
// Five-lobed maple leaf with a central vein and stem.
maple: [
    '......o......',
    '.....###.....',
    '..#..#o#..#..',
    '..##.#o#.##..',
    '...###o###...',
    '.#.##.o.##.#.',
    '.####o#o####.',
    '..####o####..',
    '...###o###...',
    '..####o####..',
    '...##.o.##...',
    '......o......',
    '......o......',
],
drop: [
    '..#..',
    '..#..',
    '.###.',
    '#####',
    '#o###',
    '#####',
    '.###.',
],
};

const ART_ACCENT: Record<ArtName, string> = {
petal: '#E0709A',
blossom: '#D9487A',
maple: '#7A2E0E',
drop: '#FFFFFF',
puffball: '#FFF6D0',
crystalA: '#FFFFFF',
crystalB: '#FFFFFF',
snowball: '#FFFFFF',
};

type PixelArt = { kind: 'pixel'; body: SkPath; accent: SkPath | null; w: number; h: number };
type VectorArt = {
kind: 'vector';
halo: SkPath | null;
stroke: SkPath | null;
fill: SkPath | null;
strokeWidth: number;
w: number;
h: number;
};
type Art = PixelArt | VectorArt;

function bitmapToPath(rows: string[], mark: string): SkPath | null {
const path = Skia.PathBuilder.Make();
let any = false;
rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
    if (row[x] === mark) {
        let run = 1;
        while (x + run < row.length && row[x + run] === mark) run++;
        // A hair of overlap hides anti-aliasing seams between pixel rows.
        path.addRect(Skia.XYWHRect(x - 0.01, y - 0.01, run + 0.02, 1.02));
        any = true;
        x += run;
    } else {
        x++;
    }
    }
});
return any ? path.build() : null;
}

/* -------------------------------------------------------------------------- */
/*  Vector art (dandelion puffball, snow crystals), drawn on a 20x20 canvas   */
/* -------------------------------------------------------------------------- */

const C = 10; // centre of the 20x20 canvas

/** A dandelion seed head seen from above: a ring of fine filaments tipped with seeds. */
function buildPuffball(): VectorArt {
const stroke = Skia.PathBuilder.Make();
const fill = Skia.PathBuilder.Make();
const halo = Skia.PathBuilder.Make();
halo.addCircle(C, C, 9.4);

const N = 22;
for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (i % 2) * 0.07;
    const long = i % 2 === 0;
    const r0 = 2.4;
    const r1 = long ? 8.3 : 6.1;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    stroke.moveTo(C + cx * r0, C + cy * r0);
    stroke.lineTo(C + cx * r1, C + cy * r1);
    fill.addCircle(C + cx * (r1 + 0.75), C + cy * (r1 + 0.75), long ? 0.95 : 0.75);
}
// Seed core.
fill.addCircle(C, C, 1.7);
return { kind: 'vector', halo: halo.build(), stroke: stroke.build(), fill: fill.build(), strokeWidth: 0.75, w: 20, h: 20 };
}

/** Six-armed crystal. `complex` adds a second pair of side branches. */
function buildCrystal(complex: boolean): VectorArt {
const stroke = Skia.PathBuilder.Make();
const fill = Skia.PathBuilder.Make();
for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 - Math.PI / 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    stroke.moveTo(C, C);
    stroke.lineTo(C + dx * 9, C + dy * 9);
    const branches = complex
    ? [
        [3.4, 3.1],
        [6.1, 2.2],
        ]
    : [[5.2, 2.7]];
    for (const [r, len] of branches) {
    const bx = C + dx * r;
    const by = C + dy * r;
    for (const s of [-1, 1]) {
        const ba = a + s * (Math.PI / 3.2);
        stroke.moveTo(bx, by);
        stroke.lineTo(bx + Math.cos(ba) * len, by + Math.sin(ba) * len);
    }
    }
}
fill.addCircle(C, C, 1.25);
return {
    kind: 'vector',
    halo: null,
    stroke: stroke.build(),
    fill: fill.build(),
    strokeWidth: complex ? 1.15 : 1.4,
    w: 20,
    h: 20,
};
}

function buildSnowball(): VectorArt {
const fill = Skia.PathBuilder.Make();
const halo = Skia.PathBuilder.Make();
fill.addCircle(C, C, 2.8);
halo.addCircle(C, C, 6);
return { kind: 'vector', halo: halo.build(), stroke: null, fill: fill.build(), strokeWidth: 1, w: 20, h: 20 };
}

const artCache: Partial<Record<ArtName, Art>> = {};

function getArt(name: ArtName): Art {
const hit = artCache[name];
if (hit) return hit;
let art: Art;
if (name === 'puffball') art = buildPuffball();
else if (name === 'crystalA') art = buildCrystal(true);
else if (name === 'crystalB') art = buildCrystal(false);
else if (name === 'snowball') art = buildSnowball();
else {
    const rows = PIXEL_SPRITES[name];
    art = {
    kind: 'pixel',
    body: bitmapToPath(rows, '#') ?? Skia.PathBuilder.Make().build(),
    accent: bitmapToPath(rows, 'o'),
    w: rows[0].length,
    h: rows.length,
    };
}
artCache[name] = art;
return art;
}

/* -------------------------------------------------------------------------- */
/*  Per-season motion                                                         */
/* -------------------------------------------------------------------------- */

type Look = {
mode: 'spin' | 'fixed';
rise: boolean;
swayFreq: number;
spinRate: number;
/** Smallest horizontal scale while turning in 3D (1 = no flip). */
flipMin: number;
/** Gentle size breathing, as a fraction. */
pulse: number;
opacity: number;
/** 'lull' = only visible while the rain eases off. */
gate?: 'lull';
};

const LOOK: Record<ParticleKind, Look> = {
petal: { mode: 'spin', rise: false, swayFreq: 0.0011, spinRate: 0.00075, flipMin: 0.6, pulse: 0, opacity: 0.92 },
sun: { mode: 'spin', rise: true, swayFreq: 0.0007, spinRate: 0.00018, flipMin: 1, pulse: 0.07, opacity: 0.9 },
leaf: { mode: 'spin', rise: false, swayFreq: 0.0013, spinRate: 0.0009, flipMin: 0.2, pulse: 0, opacity: 0.92 },
snow: { mode: 'spin', rise: false, swayFreq: 0.0009, spinRate: 0.00032, flipMin: 0.6, pulse: 0, opacity: 0.92 },
rain: { mode: 'fixed', rise: false, swayFreq: 0, spinRate: 0, flipMin: 1, pulse: 0, opacity: 0.9, gate: 'lull' },
};

/** Monsoon swells and eases: 0.1 = a few drizzle lines, 1 = full downpour. ~18s cycle. */
function rainIntensity(t: number) {
'worklet';
const s = 0.5 + 0.5 * Math.sin(t * 0.00035 - 1.2);
return 0.1 + 0.9 * s * s;
}

/** 0..1 swell that is visible roughly 60% of the time, with ~28s between peaks. */
function easterEnvelope(t: number) {
'worklet';
const s = Math.sin(t * 0.00022);
return Math.min(1, Math.max(0, (s + 0.25) * 1.6));
}

function spinFor(i: number) {
return (i % 2 === 0 ? 1 : -1) * (0.2 + (i % 4) * 0.12);
}

function seedsFor(i: number) {
return {
    x: ((i * 37 + 19) % 101) / 101,
    y: ((i * 61 + 7) % 97) / 97,
};
}

function makeParticles(kind: ParticleKind, density: number): ParticleSpec[] {
const n = (base: number) => Math.max(1, Math.round(base * density));
switch (kind) {
    case 'petal':
    return Array.from({ length: n(8) }, (_, i) => {
        const blossom = i % 4 === 0;
        return {
        ...seedsFor(i),
        art: blossom ? 'blossom' : 'petal',
        size: blossom ? 20 + (i % 3) * 2 : 14 + (i % 3) * 2,
        speed: 0.00006 + (i % 5) * 0.000016,
        drift: 0.05 + (i % 4) * 0.016,
        phase: (i % 7) * 0.9,
        spin: spinFor(i),
        wind: 0,
        rank: 0,
        };
    });
    case 'sun':
    return Array.from({ length: n(5) }, (_, i) => ({
        ...seedsFor(i),
        art: 'puffball' as const,
        size: 20 + (i % 3) * 4,
        speed: 0.00003 + (i % 4) * 0.000009,
        drift: 0.06 + (i % 3) * 0.02,
        phase: (i % 7) * 0.9,
        spin: spinFor(i),
        wind: 0.000006 + (i % 3) * 0.000003,
        rank: 0,
    }));
    case 'leaf':
    return Array.from({ length: n(7) }, (_, i) => ({
        ...seedsFor(i),
        art: 'maple' as const,
        size: 16 + (i % 3) * 2.5,
        speed: 0.00007 + (i % 5) * 0.000018,
        drift: 0.06 + (i % 4) * 0.018,
        phase: (i % 7) * 0.9,
        spin: spinFor(i),
        wind: 0,
        rank: 0,
    }));
    case 'snow':
    return Array.from({ length: n(10) }, (_, i) => {
        const ball = i % 4 === 3;
        return {
        ...seedsFor(i),
        art: ball ? ('snowball' as const) : i % 2 === 0 ? ('crystalA' as const) : ('crystalB' as const),
        size: ball ? 8 + (i % 2) * 2 : 13 + (i % 3) * 2.5,
        speed: 0.000065 + (i % 5) * 0.000018,
        drift: 0.05 + (i % 4) * 0.016,
        phase: (i % 7) * 0.9,
        spin: spinFor(i),
        wind: 0,
        rank: 0,
        };
    });
    case 'rain':
    // The occasional pixel droplet, only while the rain eases off.
    return Array.from({ length: n(3) }, (_, i) => {
        const speed = 0.0002 + (i % 3) * 0.00003;
        return {
        ...seedsFor(i + 3),
        art: 'drop' as const,
        size: 8 + (i % 2) * 2,
        speed,
        drift: 0,
        phase: i * 1.3,
        spin: 0,
        wind: speed * 0.12,
        rank: 0,
        };
    });
}
}

function makeRain(density: number): ParticleSpec[] {
const count = Math.max(1, Math.round(16 * density));
return Array.from({ length: count }, (_, i) => ({
    ...seedsFor(i),
    art: 'drop' as const,
    size: 2.1 + (i % 3) * 0.7,
    speed: 0.00043 + (i % 5) * 0.00006,
    drift: 0.08,
    phase: (i % 7) * 0.9,
    spin: 0,
    wind: 0,
    // Scrambled order so the lulls thin out evenly instead of emptying one side.
    rank: ((i * 7) % count) / count,
}));
}

function makeMotes(density: number): ParticleSpec[] {
const count = Math.max(1, Math.round(4 * density));
return Array.from({ length: count }, (_, i) => ({
    ...seedsFor(i + 11),
    art: 'puffball' as const,
    size: 2 + (i % 2),
    speed: 0.00003 + (i % 4) * 0.00001,
    drift: 0.04 + (i % 3) * 0.015,
    phase: (i % 7) * 1.1,
    spin: 0,
    wind: 0,
    rank: 0,
}));
}

/* -------------------------------------------------------------------------- */
/*  Particles                                                                 */
/* -------------------------------------------------------------------------- */

function Sprite({
spec,
look,
width,
height,
clock,
color,
subtle,
}: {
spec: ParticleSpec;
look: Look;
width: number;
height: number;
clock: SharedValue<number>;
color: string;
subtle: boolean;
}) {
const art = useMemo(() => getArt(spec.art), [spec.art]);
const accent = ART_ACCENT[spec.art];
const { w, h } = art;
const { mode, rise, swayFreq, spinRate, flipMin, pulse, opacity: baseOpacity, gate } = look;

const transform = useDerivedValue(() => {
    const t = clock.value;
    const travel = (t * spec.speed + spec.y) % 1.18;
    const sway = Math.sin(t * swayFreq + spec.phase) * spec.drift * width;
    const span = width + 12;
    const raw = spec.x * width + sway + t * spec.wind * width;
    const x = (((raw % span) + span) % span) - 6;

    let y = rise ? (1.06 - travel) * height : (travel - 0.12) * height;
    if (rise) y += Math.sin(t * 0.0021 + spec.phase * 1.7) * 3;

    const rotation =
    mode === 'spin' ? (t * spec.spin * spinRate + spec.phase) % (Math.PI * 2) : 0;
    const flipX =
    flipMin < 1
        ? flipMin + (1 - flipMin) * Math.abs(Math.cos(t * 0.0017 + spec.phase * 2))
        : 1;
    const breathe = 1 + pulse * Math.sin(t * 0.0016 + spec.phase);
    const scale = (spec.size / Math.max(w, h)) * breathe;

    return [
    { translateX: x },
    { translateY: y },
    { rotate: rotation },
    { scaleX: flipX },
    { scale },
    { translateX: -w / 2 },
    { translateY: -h / 2 },
    ];
}, [clock, height, width, spec, w, h, mode, rise, swayFreq, spinRate, flipMin, pulse]);

const opacity = useDerivedValue(() => {
    let o = baseOpacity;
    if (gate === 'lull') {
    o *= Math.min(1, Math.max(0, (0.55 - rainIntensity(clock.value)) * 3));
    }
    if (subtle) o *= 0.55 * easterEnvelope(clock.value);
    return o;
}, [clock, baseOpacity, gate, subtle]);

return (
    <Group transform={transform} opacity={opacity}>
    {art.kind === 'pixel' ? (
        <>
        <Path path={art.body} color={color} />
        {art.accent && <Path path={art.accent} color={accent} />}
        </>
    ) : (
        <>
        {art.halo && <Path path={art.halo} color={color} opacity={0.13} />}
        {art.stroke && (
            <Path
            path={art.stroke}
            color={color}
            style="stroke"
            strokeWidth={art.strokeWidth}
            strokeCap="round"
            strokeJoin="round"
            />
        )}
        {art.fill && <Path path={art.fill} color={spec.art === 'puffball' ? accent : color} />}
        </>
    )}
    </Group>
);
}

function Mote({
spec,
width,
height,
clock,
color,
subtle,
}: {
spec: ParticleSpec;
width: number;
height: number;
clock: SharedValue<number>;
color: string;
subtle: boolean;
}) {
const transform = useDerivedValue(() => {
    const t = clock.value;
    const travel = (t * spec.speed + spec.y) % 1.1;
    const x = spec.x * width + Math.sin(t * 0.0009 + spec.phase) * spec.drift * width;
    const y = (1.05 - travel) * height;
    return [{ translateX: x }, { translateY: y }];
}, [clock, height, width, spec]);

const opacity = useDerivedValue(() => {
    const s = Math.sin(clock.value * 0.003 + spec.phase * 3);
    const o = s > 0 ? 0.15 + s * 0.75 : 0.1;
    return subtle ? o * 0.55 * easterEnvelope(clock.value) : o;
}, [clock, spec, subtle]);

return (
    <Group transform={transform} opacity={opacity}>
    <Rect x={0} y={0} width={spec.size} height={spec.size} color={color} />
    </Group>
);
}

function RainParticle({
spec,
width,
height,
clock,
color,
subtle,
}: {
spec: ParticleSpec;
width: number;
height: number;
clock: SharedValue<number>;
color: string;
subtle: boolean;
}) {
const p1 = useDerivedValue(() => {
    const travel = (clock.value * spec.speed + spec.y) % 1.25;
    const x = spec.x * width + travel * width * 0.12;
    return { x, y: (travel - 0.12) * height };
}, [clock, height, spec, width]);
const p2 = useDerivedValue(
    () => ({
    x: p1.value.x - 2.5,
    y: p1.value.y + 12 + spec.size,
    }),
    [p1, spec.size],
);
// Each streak fades in only when the downpour is strong enough to include it.
const opacity = useDerivedValue(() => {
    const it = rainIntensity(clock.value);
    const o = Math.min(1, Math.max(0, (it * 1.15 - spec.rank) * 4)) * 0.62;
    return subtle ? o * 0.55 * easterEnvelope(clock.value) : o;
}, [clock, spec, subtle]);

return (
    <Line
    p1={p1}
    p2={p2}
    color={color}
    strokeWidth={Math.max(1, spec.size * 0.35)}
    opacity={opacity}
    strokeCap="round"
    />
);
}

/* -------------------------------------------------------------------------- */
/*  Layer                                                                     */
/* -------------------------------------------------------------------------- */

export default function SeasonalParticleLayer({
kind,
colors,
active,
density = 1,
subtle = false,
}: Props) {
const [size, setSize] = useState({ width: 1, height: 1 });
const clock = useSharedValue(0);
const particles = useMemo(() => makeParticles(kind, density), [kind, density]);
const rain = useMemo(() => (kind === 'rain' ? makeRain(density) : []), [kind, density]);
const motes = useMemo(() => (kind === 'sun' ? makeMotes(density) : []), [kind, density]);
const palette = colors.length ? colors : ['#FFFFFF'];
const look = LOOK[kind];

const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize({ width: Math.max(1, width), height: Math.max(1, height) });
};

const frame = useFrameCallback((info) => {
    clock.value = info.timeSinceFirstFrame ?? 0;
}, false);

// Start/stop the clock whenever `active` changes (e.g. the modal closes).
useEffect(() => {
    frame.setActive(active);
    return () => frame.setActive(false);
}, [active, frame]);

return (
    <View pointerEvents="none" onLayout={onLayout} style={StyleSheet.absoluteFill}>
    <Canvas style={StyleSheet.absoluteFill}>
        {active &&
        rain.map((spec, index) => (
            <RainParticle
            key={`rain-${index}`}
            spec={spec}
            width={size.width}
            height={size.height}
            clock={clock}
            color={palette[index % palette.length] ?? '#FFFFFF'}
            subtle={subtle}
            />
        ))}

        {active &&
        motes.map((spec, index) => (
            <Mote
            key={`mote-${index}`}
            spec={spec}
            width={size.width}
            height={size.height}
            clock={clock}
            color={palette[(index + 1) % palette.length] ?? '#FFE9A0'}
            subtle={subtle}
            />
        ))}

        {active &&
        particles.map((spec, index) => (
            <Sprite
            key={`${kind}-${index}`}
            spec={spec}
            look={look}
            width={size.width}
            height={size.height}
            clock={clock}
            color={palette[index % palette.length] ?? '#FFFFFF'}
            subtle={subtle}
            />
        ))}
    </Canvas>
    </View>
);
}