import { CITY_GRID, CITY_TILE } from './CityCoordinates';
import type { CitySeason, CitySeasonPalette, CityTimeOfDay } from './CityTypes';

export const CITY_CONFIG = {
  grid: CITY_GRID,
  tile: CITY_TILE,
  padding: 20,
  minZoom: 1.9,
  maxZoom: 4.8,
  initialZoom: 3.1,
  fitZoom: 1.9,
  cameraAnimationDuration: 260,
} as const;

export const CITY_INK = '#2B211C';

export const CITY_PALETTES: Record<CitySeason, CitySeasonPalette> = {
  summer: {
    grass: ['#7DC24E', '#8BD05A', '#97DA67'],
    grassDark: '#599436',
    grassPatch: '#6DB043',
    road: '#585D65',
    roadDark: '#444950',
    roadLine: '#FFF5D6',
    sidewalk: '#E9DFCC',
    curb: '#C2B59D',
    pathStone: '#D5CBB7',
    pathBrick: '#D19168',
    pathPlank: '#9E683E',
    water: '#40B5D9',
    waterDeep: '#2289B0',
    leaf: '#438F39',
    leafLight: '#6DB850',
    leafDark: '#286325',
    leafAccent: '#F28AA8',
    pine: '#235C36',
    flowers: ['#FF5C82', '#FFD038', '#FFFFFF', '#A978FF'],
    rock: '#8B9396',
    sky: '#A8D8F0',
  },
  autumn: {
    grass: ['#BAAC64', '#CBB873', '#ADA05E'],
    grassDark: '#8B7C43',
    grassPatch: '#A49554',
    road: '#64605B',
    roadDark: '#4E4A46',
    roadLine: '#FFE8C2',
    sidewalk: '#E0D1B8',
    curb: '#BAA588',
    pathStone: '#C9B99F',
    pathBrick: '#C98A5F',
    pathPlank: '#91603B',
    water: '#549EB2',
    waterDeep: '#38768A',
    leaf: '#D46426',
    leafLight: '#F09D38',
    leafDark: '#963A1B',
    leafAccent: '#E04B40',
    pine: '#3D6237',
    flowers: ['#FF9433', '#DE5238', '#FFD778', '#D67468'],
    rock: '#918A7F',
    sky: '#E0B596',
  },
  winter: {
    grass: ['#D5DEE2', '#E5EBED', '#C8D3D9'],
    grassDark: '#A3B4BC',
    grassPatch: '#BFCED4',
    road: '#656D74',
    roadDark: '#4F565C',
    roadLine: '#FFFFFF',
    sidewalk: '#EDF2F4',
    curb: '#C0CCD0',
    pathStone: '#CFD9DC',
    pathBrick: '#D1BEB0',
    pathPlank: '#856E5E',
    water: '#75BCD4',
    waterDeep: '#4E94B0',
    leaf: '#66877D',
    leafLight: '#91B0A7',
    leafDark: '#426159',
    leafAccent: '#DFECEE',
    pine: '#2E574E',
    flowers: ['#F2F8FA', '#CBE3ED', '#EDE0DC', '#FFFFFF'],
    rock: '#94A0A5',
    sky: '#B8D0E0',
  },
  monsoon: {
    grass: ['#629C4E', '#72AC5C', '#7DB767'],
    grassDark: '#43763A',
    grassPatch: '#538B44',
    road: '#4B5358',
    roadDark: '#3A4146',
    roadLine: '#F0EAD2',
    sidewalk: '#C5CCC0',
    curb: '#9EA89A',
    pathStone: '#B0B8AB',
    pathBrick: '#B8967B',
    pathPlank: '#78563B',
    water: '#369AB8',
    waterDeep: '#1E728C',
    leaf: '#2B6E3C',
    leafLight: '#499452',
    leafDark: '#1A4D29',
    leafAccent: '#7DC279',
    pine: '#1B4E2F',
    flowers: ['#F06E8F', '#FFC947', '#F2FAF4', '#9490F0'],
    rock: '#75827D',
    sky: '#91B4C2',
  },
};

export const CITY_BUILDING_SHADOW = {
  color: '#1A130D',
  opacity: 0.26,
  offsetX: 11,
  offsetY: 14,
} as const;

/** Dynamic directional ground shadow vectors that shift with sun/moon position. */
export const CITY_SHADOW_VECTORS: Record<
  CityTimeOfDay,
  { offsetX: number; offsetY: number; color: string; opacity: number }
> = {
  day: { offsetX: 11, offsetY: 13, color: '#1E2818', opacity: 0.22 },
  sunset: { offsetX: 24, offsetY: 15, color: '#2B1622', opacity: 0.28 },
  night: { offsetX: -9, offsetY: 14, color: '#090D1E', opacity: 0.34 },
};

export const CITY_WINDOW_COLORS: Record<
  CityTimeOfDay,
  { glass: string; lit: string; frame: string; glint: string }
> = {
  day: { glass: '#76C3D9', lit: '#AEE4F2', frame: '#FAF4E8', glint: '#E8FAFF' },
  sunset: { glass: '#F2A952', lit: '#FFE28A', frame: '#F5ECDC', glint: '#FFF4CC' },
  night: { glass: '#1B2742', lit: '#FFE066', frame: '#D6CCB8', glint: '#FFF7C2' },
};

export const CITY_LIGHTING_CONFIG: Record<
  CityTimeOfDay,
  { tint: string; tintOpacity: number; lampOpacity: number; shadowOpacity: number }
> = {
  day: { tint: '#FFF6E0', tintOpacity: 0.0, lampOpacity: 0.0, shadowOpacity: 0.22 },
  sunset: { tint: '#FF7B38', tintOpacity: 0.24, lampOpacity: 0.65, shadowOpacity: 0.28 },
  night: { tint: '#070E26', tintOpacity: 0.56, lampOpacity: 0.96, shadowOpacity: 0.36 },
};
