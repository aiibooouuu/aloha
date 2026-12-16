
import type { GridPoint } from '../CityCoordinates';
import type { CityResident } from '../CityTypes';

const RESIDENT_SLOTS: GridPoint[] = [
  { col: 11, row: 18 },
  { col: 14, row: 18 },
  { col: 17, row: 18 },
  { col: 20, row: 18 },
  { col: 11, row: 21 },
  { col: 14, row: 21 },
  { col: 17, row: 21 },
  { col: 20, row: 21 },
  { col: 9, row: 16 },
  { col: 22, row: 16 },
  { col: 9, row: 19 },
  { col: 22, row: 19 },
];

export const PLAYER_HOME_POSITION: GridPoint = {
  col: 6,
  row: 8,
};

export function getResidentPosition(
  houseIndex: number | undefined,
  fallbackIndex: number,
): GridPoint {
  const index =
    Number.isInteger(houseIndex) && (houseIndex ?? -1) >= 0
      ? houseIndex!
      : fallbackIndex;

  return RESIDENT_SLOTS[index % RESIDENT_SLOTS.length];
}

export function createCurrentResident(
  id: string,
  name: string,
  avatarSeed?: string,
): CityResident {
  return {
    id,
    name,
    avatarSeed: avatarSeed?.trim() || name.trim() || 'Aloha',
    position: PLAYER_HOME_POSITION,
    isCurrentUser: true,
  };
}
