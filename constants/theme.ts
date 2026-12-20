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

export const SEASONAL_THEMES = {
  none: {
    id: 'none',
    label: 'None',
    description: 'Keep Aloha calm and minimal.',
    particle: 'none',
    accent: '#C89674',
    particleColors: [],
    intensity: 0,
  },
  'cherry-blossom': {
    id: 'cherry-blossom',
    label: 'Cherry Blossom',
    description: 'Soft petals drifting through spring.',
    particle: 'petal',
    accent: '#E8A5B5',
    particleColors: ['#F6C6D0', '#F2AFC0', '#FFFFFF', '#D98DA5'],
    intensity: 0.65,
  },
  solstice: {
    id: 'solstice',
    label: 'Solstice',
    description: 'Warm sunlight and golden summer shimmer.',
    particle: 'sun',
    accent: '#E8B85C',
    particleColors: ['#FFE3A3', '#F6C66D', '#FFFFFF', '#E8A34A'],
    intensity: 0.4,
  },
  maple: {
    id: 'maple',
    label: 'Maple',
    description: 'Warm autumn leaves drifting down.',
    particle: 'leaf',
    accent: '#C87945',
    particleColors: ['#C85D35', '#E18A45', '#D6A04B', '#9D482F'],
    intensity: 0.65,
  },
  monsoon: {
    id: 'monsoon',
    label: 'Monsoon',
    description: 'A peaceful rainy-day atmosphere.',
    particle: 'rain',
    accent: '#729DB8',
    particleColors: ['#A8D4E8', '#77B5D5', '#D5EDF7', '#6B91AE'],
    intensity: 0.7,
  },
  'snow-hush': {
    id: 'snow-hush',
    label: 'Snow Hush',
    description: 'Quiet snowfall and cool winter air.',
    particle: 'snow',
    accent: '#A9CBE3',
    particleColors: ['#FFFFFF', '#DCEEFF', '#B9D9EF', '#EDF7FF'],
    intensity: 0.65,
  },
} as const;

export type SeasonalThemeId = keyof typeof SEASONAL_THEMES;
export type SeasonalTheme = (typeof SEASONAL_THEMES)[SeasonalThemeId];

export function isSeasonalThemeId(
  value: unknown,
): value is SeasonalThemeId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(SEASONAL_THEMES, value)
  );
}

type SeasonalPaletteSet = {
  dark: ThemeTokens;
  light: ThemeTokens;
};

const makePalette = (
  bg: string,
  bgNav: string,
  surface: string,
  surfaceRaised: string,
  borderMuted: string,
  highlight: string,
  textPrimary: string,
  action: string,
  notify: string,
  celebrate: string,
): ThemeTokens => ({
  bg,
  bgNav,
  surface,
  surfaceRaised,
  borderMuted,
  highlight,
  textPrimary,
  action,
  notify,
  celebrate,
});

export const seasonalPalettes: Record<SeasonalThemeId, SeasonalPaletteSet> = {
  none: {
    dark: darkTheme,
    light: lightTheme,
  },

  'cherry-blossom': {
    dark: makePalette(
      '#1D1018', '#2C1923', '#402532', '#633A4D',
      '#85566A', '#E8A5B5', '#F9EDF1', '#BD718D',
      '#D58BA3', '#F0B7C8',
    ),
    light: makePalette(
      '#F1DDE3', '#E6C8D2', '#FFF7F9', '#E8BFCB',
      '#C994A5', '#956276', '#422D36', '#B96F89',
      '#956276', '#C47C96',
    ),
  },

  solstice: {
    dark: makePalette(
      '#1C1509', '#30230E', '#463318', '#6B4D20',
      '#96713B', '#E8B85C', '#FFF5DF', '#B88738',
      '#D6A34D', '#F0C96F',
    ),
    light: makePalette(
      '#F3E7C9', '#E8D7AD', '#FFF9E9', '#EBD49B',
      '#C6A86B', '#8C682D', '#40321B', '#B18439',
      '#8C682D', '#C3923E',
    ),
  },

  maple: {
    dark: makePalette(
      '#1D100B', '#302016', '#493020', '#70472C',
      '#96603A', '#D99A60', '#F9EDE2', '#B96635',
      '#D17A48', '#E7A15F',
    ),
    light: makePalette(
      '#F0DCCB', '#E4C6AD', '#FFF7F0', '#E8C4A8',
      '#BD896B', '#966044', '#412D23', '#B9683D',
      '#966044', '#C77B4C',
    ),
  },

  monsoon: {
    dark: makePalette(
      '#0D1820', '#162833', '#203A49', '#31586A',
      '#527C8D', '#91BED1', '#EAF5FA', '#548EAB',
      '#77AFC8', '#A8D4E8',
    ),
    light: makePalette(
      '#D8E7ED', '#C5DCE5', '#F4FAFC', '#C3DCE6',
      '#8DADBB', '#547D90', '#263B45', '#5E91A7',
      '#547D90', '#79AFC4',
    ),
  },

  'snow-hush': {
    dark: makePalette(
      '#101923', '#1B2A38', '#283B4C', '#3B566C',
      '#607D92', '#B9D9EF', '#F0F7FC', '#739BB8',
      '#91B7D0', '#C8E5F7',
    ),
    light: makePalette(
      '#DDEAF3', '#C9DCE9', '#F7FBFF', '#C8DDEB',
      '#91ADBF', '#587D98', '#273B4A', '#6D98B4',
      '#587D98', '#91BBD6',
    ),
  },
};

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

