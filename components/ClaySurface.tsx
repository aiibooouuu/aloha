import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/contexts/theme-context';
import type { ThemeTokens } from '@/constants/theme';

export function adjustColor(hex: string, amount: number): string {
const clamp = (value: number) => Math.min(255, Math.max(0, value));
const normalized = hex.replace('#', '');
const number = parseInt(normalized, 16);

const r = clamp(((number >> 16) & 0xff) + amount);
const g = clamp(((number >> 8) & 0xff) + amount);
const b = clamp((number & 0xff) + amount);

return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

type ClaySurfaceProps = {
children?: React.ReactNode;
style?: StyleProp<ViewStyle>;
outerStyle?: StyleProp<ViewStyle>;
tint?: string;
pressed?: boolean;
radius?: number;
flat?: boolean;
};

export function ClaySurface({
children,
style,
outerStyle,
tint,
pressed = false,
radius = 22,
flat = false,
}: ClaySurfaceProps) {
const { tokens } = useTheme();
const styles = React.useMemo(() => createStyles(tokens), [tokens]);
const base = tint ?? tokens.surface;

if (flat) {
    return (
    <View style={[pressed ? styles.clayWrapPressed : styles.clayWrapRaised, { borderRadius: radius }, outerStyle]}>
        <View
        style={[
            styles.claySurface,
            { borderRadius: radius, backgroundColor: base },
            pressed && styles.claySurfaceInset,
            style,
        ]}
        >
        {children}
        </View>
    </View>
    );
}

const highlight = adjustColor(base, pressed ? -6 : 14);
const shadowTone = adjustColor(base, pressed ? -18 : -20);

return (
    <View style={[pressed ? styles.clayWrapPressed : styles.clayWrapRaised, { borderRadius: radius }, outerStyle]}>
    <LinearGradient
        colors={pressed ? [shadowTone, base] : [highlight, base, shadowTone]}
        start={{ x: 0.08, y: 0 }}
        end={{ x: 0.92, y: 1 }}
        style={[styles.claySurface, { borderRadius: radius }, pressed && styles.claySurfaceInset, style]}
    >
        {children}
    </LinearGradient>
    </View>
);
}

function createStyles(t: ThemeTokens) {
return StyleSheet.create({
    clayWrapRaised: {
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
    },
    clayWrapPressed: {
    shadowColor: '#000',
    shadowOpacity: 0.32,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    },
    claySurface: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    padding: 18,
    },
    claySurfaceInset: {
    borderColor: 'rgba(0,0,0,0.28)',
    },
});
}