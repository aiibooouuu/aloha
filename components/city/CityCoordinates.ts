
/**
 * Aloha City — Isometric Coordinate System
 *
 * Converts between logical grid coordinates and projected
 * isometric world coordinates.
 *
 * Grid coordinates:
 *   col = horizontal grid position
 *   row = vertical grid position
 *
 * World coordinates:
 *   x = projected horizontal position
 *   y = projected vertical position
 *
 * This module has no React Native dependencies.
 */

export const CITY_GRID = {
  columns: 32,
  rows: 24,
} as const;

export const CITY_TILE = {
  width: 96,
  height: 48,
} as const;

export const CITY_HALF_TILE = {
  width: CITY_TILE.width / 2,
  height: CITY_TILE.height / 2,
} as const;

export type GridPoint = {
  col: number;
  row: number;
};

export type WorldPoint = {
  x: number;
  y: number;
};

export type WorldBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
};

/**
 * Converts a grid position into an isometric world position.
 */
export function gridToWorld(
  point: GridPoint,
): WorldPoint {
  const { col, row } = point;

  return {
    x: (col - row) * CITY_HALF_TILE.width,
    y: (col + row) * CITY_HALF_TILE.height,
  };
}

/**
 * Converts an isometric world position back into
 * fractional grid coordinates.
 */
export function worldToGrid(
  point: WorldPoint,
): GridPoint {
  const normalizedX = point.x / CITY_HALF_TILE.width;
  const normalizedY = point.y / CITY_HALF_TILE.height;

  return {
    col: (normalizedX + normalizedY) / 2,
    row: (normalizedY - normalizedX) / 2,
  };
}

/**
 * Returns the centre of a grid tile.
 */
export function getTileCenter(
  point: GridPoint,
): WorldPoint {
  return gridToWorld({
    col: point.col + 0.5,
    row: point.row + 0.5,
  });
}

/**
 * Checks whether a grid position is inside the city.
 */
export function isInsideCity(
  point: GridPoint,
): boolean {
  return (
    point.col >= 0 &&
    point.row >= 0 &&
    point.col < CITY_GRID.columns &&
    point.row < CITY_GRID.rows
  );
}

/**
 * Returns the projected bounds of the four outer
 * grid corners.
 */
export function getCityWorldBounds(): WorldBounds {
  const corners = [
    gridToWorld({ col: 0, row: 0 }),
    gridToWorld({ col: CITY_GRID.columns, row: 0 }),
    gridToWorld({ col: 0, row: CITY_GRID.rows }),
    gridToWorld({
      col: CITY_GRID.columns,
      row: CITY_GRID.rows,
    }),
  ];

  const xs = corners.map((point) => point.x);
  const ys = corners.map((point) => point.y);

  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Converts a fractional grid position into the nearest
 * integer tile coordinates.
 */
export function snapToGrid(
  point: GridPoint,
): GridPoint {
  return {
    col: Math.round(point.col),
    row: Math.round(point.row),
  };
}
