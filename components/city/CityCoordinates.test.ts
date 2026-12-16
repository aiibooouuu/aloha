
import { describe, expect, it } from 'vitest';

import {
  gridToWorld,
  worldToGrid,
  getTileCenter,
  getCityWorldBounds,
  isInsideCity,
  snapToGrid,
} from './CityCoordinates';

describe('CityCoordinates', () => {
  it('projects the grid origin correctly', () => {
    expect(gridToWorld({ col: 0, row: 0 })).toEqual({
      x: 0,
      y: 0,
    });
  });

  it('projects adjacent grid positions correctly', () => {
    expect(gridToWorld({ col: 1, row: 0 })).toEqual({
      x: 48,
      y: 24,
    });

    expect(gridToWorld({ col: 0, row: 1 })).toEqual({
      x: -48,
      y: 24,
    });
  });

  it('converts fractional grid coordinates back correctly', () => {
    const original = { col: 7.25, row: 12.75 };
    const world = gridToWorld(original);
    const result = worldToGrid(world);

    expect(result.col).toBeCloseTo(original.col);
    expect(result.row).toBeCloseTo(original.row);
  });

  it('calculates the centre of a tile', () => {
    expect(getTileCenter({ col: 0, row: 0 })).toEqual({
      x: 0,
      y: 24,
    });
  });

  it('calculates projected city bounds', () => {
    expect(getCityWorldBounds()).toEqual({
      minX: -1152,
      minY: 0,
      maxX: 1536,
      maxY: 1344,
      width: 2688,
      height: 1344,
    });
  });

  it('checks city grid boundaries', () => {
    expect(isInsideCity({ col: 0, row: 0 })).toBe(true);
    expect(isInsideCity({ col: 31, row: 23 })).toBe(true);
    expect(isInsideCity({ col: 32, row: 23 })).toBe(false);
    expect(isInsideCity({ col: -1, row: 0 })).toBe(false);
  });

  it('snaps fractional coordinates to the nearest tile', () => {
    expect(
      snapToGrid({ col: 4.7, row: 9.2 }),
    ).toEqual({
      col: 5,
      row: 9,
    });
  });
});
