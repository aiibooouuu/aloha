
import type { GridPoint } from './CityCoordinates';

export type CitySeason = 'summer' | 'autumn' | 'winter' | 'monsoon';

export type CityTimeOfDay = 'day' | 'sunset' | 'night';

export type CityBuildingKind =
  | 'home'
  | 'gym'
  | 'music'
  | 'garden'
  | 'square'
  | 'apartment';

export type CityBuilding = {
  id: string;
  name: string;
  subtitle: string;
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
