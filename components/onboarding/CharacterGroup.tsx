import React from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Ellipse } from 'react-native-svg';
import { Blobatar } from '@blobatar/react-native';
import { GROUND_Y } from './Clay';

type Slot = { dx: number; floor: number; s: number; z: number; rot: number };

// Slot 0 is always front-centre.
const SLOTS_FIVE: Slot[] = [
{ dx: 0, floor: 1.08, s: 1.04, z: 5, rot: 0 },
{ dx: 0.56, floor: 1.05, s: 0.88, z: 4, rot: -5 },
{ dx: 0.31, floor: 0.76, s: 0.8, z: 2, rot: -3 },
{ dx: -0.32, floor: 0.78, s: 0.78, z: 2, rot: 3 },
{ dx: -0.54, floor: 1.06, s: 0.86, z: 4, rot: 5 },
];

const SLOTS_QUAD: Slot[] = [
{ dx: 0, floor: 1.08, s: 1.04, z: 5, rot: 0 },
{ dx: 0.56, floor: 1.05, s: 0.88, z: 4, rot: -5 },
{ dx: -0.04, floor: 0.78, s: 0.8, z: 2, rot: 1 },
{ dx: -0.54, floor: 1.06, s: 0.86, z: 4, rot: 5 },
];

const SLOTS_TRIO: Slot[] = [
{ dx: 0, floor: 1.08, s: 1.04, z: 5, rot: 0 },
{ dx: 0.52, floor: 1.05, s: 0.9, z: 4, rot: -5 },
{ dx: -0.3, floor: 0.78, s: 0.82, z: 2, rot: 3 },
];

export const STAGE_RATIO = 1.25;
const BODY_HALF = 0.36;

// Soft, true-ellipse contact shadow layers tucked directly under each character's base
const CONTACT_ELLIPSES = [
{ rx: 0.33, ry: 0.052, alpha: 0.12 },
{ rx: 0.24, ry: 0.036, alpha: 0.18 },
{ rx: 0.15, ry: 0.022, alpha: 0.25 },
];

// Subtle ambient floor glow under the front huddle
const AMBIENT_FLOOR_Y = 1.055;
const AMBIENT_ELLIPSES = [
{ rxRatio: 0.46, ryRatio: 0.085, alpha: 0.1 },
{ rxRatio: 0.35, ryRatio: 0.055, alpha: 0.14 },
];

type Props = {
/** 3, 4 or 5 names. The member at index `active` (default 0) is the featured center one. */
names: string[];
/** Size of the featured character. */
size: number;
/** Stage width (usually the screen width). */
width: number;
/** Page index. Fixed pose when no scrollX; layering order when scroll-driven. */
active?: number;
/** Scroll-driven mode: the horizontal scroll offset of a paging ScrollView. */
scrollX?: Animated.Value;
pageWidth?: number;
pages?: number;
/** Fixed mode only: extra scale for the featured character (e.g. a pop spring). */
centerScale?: Animated.Value;
/** Horizontal spacing. 1 = default, 0.8 = shoulder to shoulder, 1.2 = roomy. */
tightness?: number;
/** How much everyone leans toward the centre. 0 = upright, 1 = default. */
lean?: number;
/** Optional: keep member 0 pinned in the center while others rotate on scroll. */
pinCenter?: boolean;
style?: StyleProp<ViewStyle>;
};

const mod = (n: number, m: number) => ((n % m) + m) % m;

export default function CharacterGroup({
names,
size,
width,
active = 0,
scrollX,
pageWidth = width,
pages = names.length,
centerScale,
tightness = 1,
lean = 1,
pinCenter = false,
style,
}: Props) {
const slots = names.length >= 5 ? SLOTS_FIVE : names.length === 4 ? SLOTS_QUAD : SLOTS_TRIO;
const count = slots.length;
const members = names.slice(0, count);
const stageH = size * STAGE_RATIO;

const room = width / 2 - 4;
const spread = Math.max(
    0.4,
    Math.min(
    1,
    ...slots
        .filter((s) => s.dx !== 0)
        .map((s) => (room - BODY_HALF * s.s * size) / (Math.abs(s.dx) * tightness * size)),
    ),
);

const slotOf = (member: number, page: number): Slot => {
    if (pinCenter) {
    if (member === 0) return slots[0];
    const ringIdx = mod(member - 1 - page, count - 1) + 1;
    return slots[ringIdx];
    }
    return slots[mod(member - page, count)];
};

const cx = (s: Slot) => width / 2 + s.dx * tightness * size * spread;

const driven = (member: number, f: (s: Slot) => number) => {
    if (scrollX && pages > 1) {
    const input = Array.from({ length: pages }, (_, p) => p * pageWidth);
    return scrollX.interpolate({
        inputRange: input,
        outputRange: input.map((_, p) => f(slotOf(member, p))),
        extrapolate: 'clamp',
    });
    }
    return f(slotOf(member, active));
};

const drivenDeg = (member: number, f: (s: Slot) => number) => {
    if (scrollX && pages > 1) {
    const input = Array.from({ length: pages }, (_, p) => p * pageWidth);
    return scrollX.interpolate({
        inputRange: input,
        outputRange: input.map((_, p) => `${f(slotOf(member, p))}deg`),
        extrapolate: 'clamp',
    });
    }
    return `${f(slotOf(member, active))}deg`;
};

const sharedHalf = Math.max(
    ...slots.map((s) => Math.abs(s.dx) * tightness * size * spread + BODY_HALF * s.s * size),
);
const sharedW = Math.min(width - 8, sharedHalf * 2 + size * 0.12);

return (
    <View style={[{ width, height: stageH, pointerEvents: 'none' }, style]}>
    {/* 1. Soft SVG ambient floor shadow under the huddle */}
    <Svg
        width={width}
        height={stageH}
        style={[StyleSheet.absoluteFill, { zIndex: 0 }]}
    >
        {AMBIENT_ELLIPSES.map((l, i) => (
        <Ellipse
            key={`ambient-${i}`}
            cx={width / 2}
            cy={AMBIENT_FLOOR_Y * size}
            rx={sharedW * l.rxRatio}
            ry={size * l.ryRatio}
            fill="#070210"
            opacity={l.alpha}
        />
        ))}
    </Svg>

    {/* 2. Per-character soft elliptical contact shadows (tucked right under feet) */}
    {members.map((_, i) => {
        // Fade back-row shadows slightly so they don't look like dark bars mid-stage
        const shadowOpacity = driven(i, (s) => (s.z <= 2 ? 0.45 : s.z === 4 ? 0.8 : 1));
        return (
        <Animated.View
            key={`shadow-${i}`}
            style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size,
            height: size,
            zIndex: 1,
            opacity: shadowOpacity,
            transform: [
                { translateX: driven(i, (s) => cx(s) - size / 2) },
                // Nudge slightly up so the character body overlaps the top half of the shadow
                { translateY: driven(i, (s) => (s.floor - 0.035) * size - size / 2) },
                { scale: driven(i, (s) => s.s) },
            ],
            }}
        >
            <Svg width={size} height={size}>
            {CONTACT_ELLIPSES.map((el, eli) => (
                <Ellipse
                key={eli}
                cx={size / 2}
                cy={size / 2}
                rx={size * el.rx}
                ry={size * el.ry}
                fill="#070210"
                opacity={el.alpha}
                />
            ))}
            </Svg>
        </Animated.View>
        );
    })}

    {/* 3. Characters, always above every shadow */}
    {members.map((name, i) => {
        const here = slotOf(i, active);
        const featured = here === slots[0];

        const baseScale = driven(i, (s) => s.s);
        const scale =
        centerScale && featured && typeof baseScale === 'number'
            ? Animated.multiply(centerScale, baseScale)
            : baseScale;

        return (
        <Animated.View
            key={i}
            style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size,
            height: size,
            zIndex: here.z + 10,
            transform: [
                { translateX: driven(i, (s) => cx(s) - size / 2) },
                { translateY: driven(i, (s) => (s.floor - (GROUND_Y - 0.5) * s.s) * size - size / 2) },
                { scale },
                { rotate: drivenDeg(i, (s) => s.rot * lean) },
            ],
            }}
        >
            <Blobatar name={name} size={size} />
        </Animated.View>
        );
    })}
    </View>
);
}