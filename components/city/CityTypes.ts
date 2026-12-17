import type { ReactNode } from 'react';
import type { GridPoint } from './CityCoordinates';

export type CitySeason = 'summer' | 'autumn' | 'winter' | 'monsoon';

export type CityTimeOfDay = 'day' | 'sunset' | 'night';

export type CityBuildingKind =
  | 'home'
  | 'gym'
  | 'music'
  | 'garden'
  | 'square'
  | 'apartment'
  | 'cafe'
  | 'library'
  | 'market'
  | 'transit'
  | 'playground'
  | 'civic'
  | 'shop'
  | 'landmark';

export type CityBuilding = {
  id: string;
  name: string;
  subtitle: string;
  description?: string;
  kind: CityBuildingKind;
  position: GridPoint;
  width: number;
  depth: number;
  height: number;
  color: string;
  roofColor: string;
  accentColor: string;
  interactive: boolean;
};

export type CityResident = {
  id: string;
  name: string;
  avatarSeed: string;
  position: GridPoint;
  isCurrentUser: boolean;
  mood?: string;
  action?: string;
  online?: boolean;
  houseIndex?: number;
};

export type CityEnvironment = {
  season: CitySeason;
  timeOfDay: CityTimeOfDay;
  reducedMotion: boolean;
  animationIntensity: number;
};

export type CityCameraState = {
  x: number;
  y: number;
  scale: number;
};

export type CityGesture = 'wave' | 'cheer' | 'flowers';

export type CityDepthItem = {
  key: string;
  depth: number;
  node: ReactNode;
};

export type CityLampAnchor = {
  id: string;
  col: number;
  row: number;
  height?: number;
  radius?: number;
};

export type CitySeasonPalette = {
  grass: readonly [string, string, string];
  grassDark: string;
  grassPatch: string;
  road: string;
  roadDark: string;
  roadLine: string;
  sidewalk: string;
  curb: string;
  pathStone: string;
  pathBrick: string;
  pathPlank: string;
  water: string;
  waterDeep: string;
  leaf: string;
  leafLight: string;
  leafDark: string;
  leafAccent: string;
  pine: string;
  flowers: readonly [string, string, string, string];
  rock: string;
  sky: string;
};
