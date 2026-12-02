import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Svg, { Defs, Ellipse, Path, Pattern, Rect } from 'react-native-svg';
import { useFonts, BagelFatOne_400Regular } from '@expo-google-fonts/bagel-fat-one';
import { BLACK, C, WHITE, mix, useReduceMotion } from './shared';

/* -------------------------------------------------------------------------- */
/*  Hero background: Staggered pixel-art circles & micro-dot texture          */
/* -------------------------------------------------------------------------- */

const PX = 3; // 3px crisp pixel size
const TILE = 16 * PX; // 48x48px repeating tile

// Builds a stepped pixel-art circle out of horizontal pixel scanlines
function pixelGridPath(rows: string[], ox: number, oy: number) {
let d = '';
for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
    if (row[x] === '#') {
        let run = 1;
        while (x + run < row.length && row[x + run] === '#') run++;
        d += `M${ox + x * PX} ${oy + y * PX}h${run * PX}v${PX}h-${run * PX}Z`;
        x += run;
    } else {
        x++;
    }
    }
}
return d;
}

// 7x7 stepped pixel-art circle body
const PIXEL_CIRCLE_BODY = [
'..###..',
'.#####.',
'#######',
'#######',
'#######',
'.#####.',
'..###..',
];

// Top-left pixel crescent highlight inside each circle to give it a subtle 8-bit bubble feel
const PIXEL_CIRCLE_RIM = [
'..##...',
'.##....',
'.#.....',
];

// Small 3x3 pixel dot accent nestled between the main circles
const PIXEL_DOT = [
'.#.',
'###',
'.#.',
];

// Staggered two-circle layout per tile (top-left & bottom-right)
const CIRCLES_D =
pixelGridPath(PIXEL_CIRCLE_BODY, 1 * PX, 1 * PX) +
pixelGridPath(PIXEL_CIRCLE_BODY, 9 * PX, 9 * PX);

const RIMS_D =
pixelGridPath(PIXEL_CIRCLE_RIM, 1 * PX, 1 * PX) +
pixelGridPath(PIXEL_CIRCLE_RIM, 9 * PX, 9 * PX);

const DOTS_D =
pixelGridPath(PIXEL_DOT, 10 * PX, 2 * PX) +
pixelGridPath(PIXEL_DOT, 2 * PX, 10 * PX);

export function HeroBackground({ width, height }: { width: number; height: number }) {
const base = C.hero;
const circleFill = mix(base, WHITE, 0.055);
const circleRim = mix(base, WHITE, 0.095);
const dotFill = mix(base, BLACK, 0.08);

return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
    <Defs>
        <Pattern id="pixelCircles" width={TILE} height={TILE} patternUnits="userSpaceOnUse">
        <Rect width={TILE} height={TILE} fill={base} />
        <Path d={DOTS_D} fill={dotFill} />
        <Path d={CIRCLES_D} fill={circleFill} />
        <Path d={RIMS_D} fill={circleRim} />
        </Pattern>
    </Defs>
    <Rect width={width} height={height} fill={base} />
    <Rect width={width} height={height} fill="url(#pixelCircles)" />
    </Svg>
);
}

/* -------------------------------------------------------------------------- */
/*  Logo: "aloha" in a chunky, neo-brutalist / caricature face                */
/* -------------------------------------------------------------------------- */

const LOGO_FONT = 'BagelFatOne_400Regular';
const LOGO_MAX = 350;
const LOGO_WORD = ['a', 'l', 'o', 'h', 'a'];
const WOBBLE = [
{ rot: -7, dy: 0.03, s: 1.0 },
{ rot: 4, dy: -0.07, s: 1.08 },
{ rot: -3, dy: 0.05, s: 0.96 },
{ rot: 6, dy: -0.04, s: 1.1 },
{ rot: -6, dy: 0.04, s: 1.0 },
];
const RING = [
[-1, -1], [0, -1], [1, -1],
[-1, 0],           [1, 0],
[-1, 1],  [0, 1],  [1, 1],
];

export const logoWidth = (screenWidth: number) => Math.min(screenWidth - 56, LOGO_MAX);
const logoFontSize = (screenWidth: number) => logoWidth(screenWidth) / 3.3;
export const logoHeight = (screenWidth: number) => logoFontSize(screenWidth) * 1.1 + 22;

function LogoLetter({
ch,
fontSize,
rot,
dy,
s,
fill,
ink,
}: {
ch: string;
fontSize: number;
rot: number;
dy: number;
s: number;
fill: string;
ink: string;
}) {
const stroke = Math.max(2, fontSize * 0.04);
const drop = fontSize * 0.055;
const base = {
    fontFamily: LOGO_FONT,
    fontSize,
    lineHeight: fontSize * 1.1,
    includeFontPadding: false,
} as const;

return (
    <View
    importantForAccessibility="no-hide-descendants"
    style={{
        marginHorizontal: -fontSize * 0.025,
        transform: [{ translateY: dy * fontSize }, { rotate: `${rot}deg` }, { scale: s }],
    }}
    >
    {RING.map(([x, y], i) => (
        <Text
        key={i}
        style={[
            base,
            {
            position: 'absolute',
            left: x * stroke,
            top: y * stroke,
            color: ink,
            textShadowColor: ink,
            textShadowOffset: { width: drop, height: drop * 1.15 },
            textShadowRadius: 0,
            },
        ]}
        >
        {ch}
        </Text>
    ))}
    <Text style={[base, { color: fill }]}>{ch}</Text>
    </View>
);
}

export function Logo({
width,
drop = false,
style,
}: {
width: number;
drop?: boolean;
style?: StyleProp<ViewStyle>;
}) {
const reduceMotion = useReduceMotion();
const [fontsLoaded] = useFonts({ [LOGO_FONT]: BagelFatOne_400Regular });
const y = useRef(new Animated.Value(drop ? -36 : 0)).current;
const o = useRef(new Animated.Value(drop ? 0 : 1)).current;

useEffect(() => {
    if (!drop || !fontsLoaded) return;
    if (reduceMotion) {
    y.setValue(0);
    o.setValue(1);
    return;
    }
    Animated.parallel([
    Animated.timing(o, { toValue: 1, duration: 160, useNativeDriver: true }),
    Animated.spring(y, { toValue: 0, friction: 4, tension: 90, useNativeDriver: true }),
    ]).start();
}, [drop, fontsLoaded, reduceMotion, y, o]);

const fontSize = logoFontSize(width);
const h = logoHeight(width);
const ink = mix(C.hero, BLACK, 0.8);

return (
    <Animated.View
    accessible
    accessibilityLabel="aloha"
    accessibilityRole="image"
    style={[
        { alignItems: 'center', height: h, justifyContent: 'center' },
        style,
        { opacity: fontsLoaded ? o : 0, transform: [{ translateY: y }] },
    ]}
    >
    {fontsLoaded && (
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: fontSize * 0.08 }}>
        {LOGO_WORD.map((ch, i) => (
            <LogoLetter
            key={i}
            ch={ch}
            fontSize={fontSize}
            fill={C.text}
            ink={ink}
            {...WOBBLE[i]}
            />
        ))}
        </View>
    )}
    </Animated.View>
);
}

/* -------------------------------------------------------------------------- */
/*  Clay: 100% Solid Classic 3D surface — ZERO dots, ZERO SVG grain           */
/* -------------------------------------------------------------------------- */

export type ClayDepth = 'raised' | 'dented';

export function Clay({
color,
radius,
depth = 'raised',
edgeColor,
style,
contentStyle,
children,
}: {
color: string;
radius: number;
depth?: ClayDepth;
edgeColor?: string;
style?: StyleProp<ViewStyle>;
contentStyle?: StyleProp<ViewStyle>;
children?: React.ReactNode;
}) {
const dented = depth === 'dented';

const lipColor = edgeColor ?? mix(color, BLACK, dented ? 0.16 : 0.25);
const borderColor = edgeColor ?? mix(color, BLACK, dented ? 0.14 : 0.12);
const topRimColor = edgeColor ?? (dented ? mix(color, BLACK, 0.2) : mix(color, WHITE, 0.35));
const lipDepth = dented ? 0 : radius >= 22 ? 4 : 3;

const shadow: ViewStyle = dented
    ? {}
    : {
        shadowColor: '#160D29',
        shadowOpacity: 0.1,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 3 },
        elevation: 3,
    };

return (
    <View
    style={[
        {
        borderRadius: radius,
        backgroundColor: lipColor,
        paddingBottom: lipDepth,
        paddingTop: dented ? 2 : 0,
        },
        shadow,
        style,
    ]}
    >
    <View
        style={[
        {
            borderRadius: Math.max(4, radius - 1),
            backgroundColor: color,
            borderWidth: 1.5,
            borderColor,
            borderTopColor: topRimColor,
            overflow: 'hidden',
        },
        contentStyle,
        ]}
    >
        {children}
    </View>
    </View>
);
}

/* -------------------------------------------------------------------------- */
/*  Ground pool: True elliptical ambient shadow under a standalone character   */
/* -------------------------------------------------------------------------- */

export const GROUND_Y = 0.84;

const POOL_LAYERS = [
{ rx: 0.36, ry: 0.055, opacity: 0.12 },
{ rx: 0.26, ry: 0.04, opacity: 0.18 },
{ rx: 0.16, ry: 0.025, opacity: 0.24 },
];

export function GroundPool({ size }: { size: number }) {
const cy = size * GROUND_Y;
return (
    <Svg
    width={size}
    height={size}
    style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}
    >
    {POOL_LAYERS.map((l, i) => (
        <Ellipse
        key={i}
        cx={size / 2}
        cy={cy}
        rx={size * l.rx}
        ry={size * l.ry}
        fill="#090314"
        opacity={l.opacity}
        />
    ))}
    </Svg>
);
}