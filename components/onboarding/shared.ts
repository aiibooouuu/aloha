import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export const WHITE = '#FBF7F4'; // Milk
export const BLACK = '#160C06'; // Balsamico

// Warm Autumn Espresso & Blush Oat Onboarding Palette
export const C = {
  hero: '#332116',      // Wood Bark / Rich Espresso hero stage
  sheet: '#24160E',     // Deep Balsamico sheet surface (used by FeatureTour)
  well: '#24160E',      // Deep Balsamico well
  raised: '#5C402F',    // Espresso Bar raised clay
  border: '#78533B',    // Mocha Delight muted border (used by FeatureTour)
  text: '#FBF7F4',      // Milk cream text
  textSoft: '#E8D8CE',  // Blush Oat secondary text
  textFaint: '#C89674', // Baker's Dream muted text
  focus: '#C89674',     // Baker's Dream focus ring
  notify: '#B98F88',    // Dusty Rose alert
} as const;

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function mix(colorA: string, colorB: string, weightB: number): string {
  const [r1, g1, b1] = parseHex(colorA);
  const [r2, g2, b2] = parseHex(colorB);
  const w = Math.max(0, Math.min(1, weightB));
  const r = Math.round(r1 + (r2 - r1) * w);
  const g = Math.round(g1 + (g2 - g1) * w);
  const b = Math.round(b1 + (b2 - b1) * w);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function useReduceMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(Boolean(enabled));
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  return reduceMotion;
}