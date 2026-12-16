
import { CITY_GRID, CITY_TILE } from './CityCoordinates';

export const CITY_CONFIG = {
  grid: CITY_GRID,
  tile: CITY_TILE,
  padding: 180,
  minZoom: 0.7,
  maxZoom: 3.2,
  initialZoom: 1,
  cameraAnimationDuration: 260,
} as const;

export const CITY_PALETTES = {
  summer: {
    grass: ['#B9D49B', '#C9DDAA', '#D3E3B8'],
    grassDark: '#91B27B',
    road: '#A6A394',
    roadLine: '#F6E8C6',
    water: '#8FC6D4',
    leaf: '#638C57',
    sky: '#B8D7E8',
  },
  autumn: {
    grass: ['#C5B88C', '#D6C39A', '#B9B08A'],
    grassDark: '#A08A65',
    road: '#A49B8C',
    roadLine: '#F4DFC0',
    water: '#91B7BD',
    leaf: '#A66D43',
    sky: '#D9B9A1',
  },
  winter: {
    grass: ['#D6D9D2', '#E5E5DE', '#C9D1D1'],
    grassDark: '#A9B6B2',
    road: '#A8A9A5',
    roadLine: '#F8F4E9',
    water: '#A8CFDA',
    leaf: '#718C82',
    sky: '#B9CEDD',
  },
  monsoon: {
    grass: ['#8FAF83', '#A5C49A', '#B4CDA2'],
    grassDark: '#668E65',
    road: '#8F958D',
    roadLine: '#E9E4CE',
    water: '#6FA9B8',
    leaf: '#426E50',
    sky: '#9DBAC5',
  },
} as const;

export const CITY_BUILDING_SHADOW = {
  color: '#332116',
  opacity: 0.16,
  offsetX: 8,
  offsetY: 12,
} as const;
