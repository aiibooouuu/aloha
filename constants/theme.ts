// Aloha design system.
//
// This file is the source of truth for application colors.
// Keep color decisions here rather than scattering hex values
// throughout screens and components.
//
// The color system is a behavior contract:
//
// Base       → things that are simply present.
// Action     → things the user can interact with / active state.
// Notify     → routine attention, outline/ring only.
// Celebrate  → rare achievement moments, fill/glow.
//
// Dark is the reference implementation.
// Light ships alongside it and must be verified independently.

import { Lobster_400Regular } from '@expo-google-fonts/lobster';
import { BlackOpsOne_400Regular } from '@expo-google-fonts/black-ops-one';
import { Isometra_400Regular } from '@expo-google-fonts/isometra';
import { IndieFlower_400Regular } from '@expo-google-fonts/indie-flower';

export interface ThemeTokens {
  bg: string;
  bgNav: string;
  surface: string;
  surfaceRaised: string;
  borderMuted: string;
  highlight: string;
  textPrimary: string;
  action: string;
  notify: string;
  celebrate: string;
}

/* -------------------------------------------------------------------------- */
/*  Palette Reference Swatches                                                */
/* -------------------------------------------------------------------------- */

export const PALETTE = {
  light: {
    milk: '#FBF7F4',
    blushOat: '#E8D8CE',
    dustyRose: '#B98F88',
    cocoaTaupe: '#7A6258',
    espressoBrown: '#3B2F2A',
  },
  dark: {
    bakersDream: '#C89674',
    mochaDelight: '#91664A',
    espressoBar: '#5C402F',
    woodBark: '#332116',
    balsamico: '#160C06',
  },
} as const;

/* -------------------------------------------------------------------------- */
/*  Dark Theme — Balsamico & Rich Walnut Wood                                 */
/* -------------------------------------------------------------------------- */

const darkTheme: ThemeTokens = {
  // Base: Balsamico main background
  bg: '#160C06',

  // Navigation and secondary persistent chrome (deep wood tone)
  bgNav: '#24160E',

  // Cards and elevated boxes: Wood Bark
  surface: '#332116',

  // Elements floating above normal surfaces: Espresso Bar
  surfaceRaised: '#5C402F',

  // Borders, secondary text and inactive icons: Mocha Delight (muted)
  borderMuted: '#78533B',

  // Low-emphasis highlights, tags and subtitles: Baker's Dream
  highlight: '#C89674',

  // Primary readable text on dark walnut/espresso boxes
  textPrimary: '#F5EBE4',

  // Interactive and active states: Mocha Delight / Warm Terracotta
  action: '#91664A',

  // Routine attention / destructive outline
  notify: '#C87A5B',

  // Rare achievement / streak flame & milestone color: Baker's Dream Gold
  celebrate: '#D99B66',
};

/* -------------------------------------------------------------------------- */
/*  Light Theme — Autumn Blush Oat, Dusty Rose & Espresso Brown               */
/* -------------------------------------------------------------------------- */

const lightTheme: ThemeTokens = {
  // Base: Blush Oat main application background
  bg: '#E8D8CE',

  // Navigation and secondary persistent chrome
  bgNav: '#DFC9BC',

  // Cards and boxes: Milk (warm cream clay cards that pop against Blush Oat)
  surface: '#FBF7F4',

  // Elements floating above normal surfaces: Soft Dusty Rose tint
  surfaceRaised: '#D8B8B2',

  // Borders, secondary text and inactive icons: Dusty Rose
  borderMuted: '#B98F88',

  // Low-emphasis highlights, tags and subtitles: Cocoa Taupe
  highlight: '#7A6258',

  // Primary readable text: Espresso Brown
  textPrimary: '#3B2F2A',

  // Interactive and active states: Dusty Rose (deepened slightly so white/dark text pops)
  action: '#B98F88',

  // Routine attention: Cocoa Taupe
  notify: '#7A6258',

  // Rare achievement / milestone color: Warm Amber-Rose
  celebrate: '#A66E5C',
};

export const theme = {
  dark: darkTheme,
  light: lightTheme,
} as const;

export type ThemeMode = keyof typeof theme;

// ---------------------------------------------------------------
// Typography
//
// Plus Jakarta Sans across the app. Loaded once via useFonts() in
// the root layout — these strings must match the keys passed there.
// ---------------------------------------------------------------
export const fonts = {
  brand: 'Isometra_400Regular', // "aloha" wordmark only
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
  handwriting: 'IndieFlower_400Regular',
  Lobster_400Regular,
  BlackOpsOne_400Regular,
} as const;