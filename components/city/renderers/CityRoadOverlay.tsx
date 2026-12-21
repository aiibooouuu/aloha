import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { Group, Path, Skia } from '@shopify/react-native-skia';

import {
  gridToWorld,
  getCityWorldBounds,
} from '../CityCoordinates';

type GridRoute = Array<{ col: number; row: number }>;

const CITY_ROUTES: GridRoute[] = [
  // Main east-west avenue
  [
    { col: 2, row: 12 },
    { col: 8, row: 12 },
    { col: 16, row: 12 },
    { col: 24, row: 12 },
    { col: 30, row: 12 },
  ],

  // North-south avenue
  [
    { col: 16, row: 2 },
    { col: 16, row: 8 },
    { col: 16, row: 12 },
    { col: 16, row: 18 },
    { col: 16, row: 22 },
  ],

  // Western neighbourhood connector
  [
    { col: 7, row: 7 },
    { col: 7, row: 12 },
    { col: 7, row: 17 },
  ],

  // Eastern neighbourhood connector
  [
    { col: 25, row: 7 },
    { col: 25, row: 12 },
    { col: 25, row: 17 },
  ],
];

export default function CityRoadOverlay() {
  const { width, height } = useWindowDimensions();
  const bounds = getCityWorldBounds();

  const { roadPath, centerPath, roadWidth } = useMemo(() => {
    const scale = Math.min(
      (width * 0.92) / bounds.width,
      (height * 0.39) / bounds.height,
    );

    const centerX = width / 2;
    const topY = height * 0.49;

    const project = (point: { col: number; row: number }) => {
      const world = gridToWorld(point);

      return {
        x:
          centerX +
          (world.x - (bounds.minX + bounds.maxX) / 2) * scale,
        y: topY + (world.y - bounds.minY) * scale,
      };
    };

    const roads = Skia.PathBuilder.Make();
    const center = Skia.PathBuilder.Make();

    CITY_ROUTES.forEach((route) => {
      route.forEach((point, index) => {
        const projected = project(point);

        if (index === 0) {
          roads.moveTo(projected.x, projected.y);
          center.moveTo(projected.x, projected.y);
        } else {
          roads.lineTo(projected.x, projected.y);
          center.lineTo(projected.x, projected.y);
        }
      });
    });

    return {
      roadPath: roads.build(),
      centerPath: center.build(),
      roadWidth: Math.max(10, 25 * scale),
    };
  }, [width, height, bounds]);

  return (
    <Group>
      <Path
        path={roadPath}
        color="#77766A"
        style="stroke"
        strokeWidth={roadWidth + 3}
        strokeCap="round"
        strokeJoin="round"
      />

      <Path
        path={roadPath}
        color="#B6AD98"
        style="stroke"
        strokeWidth={roadWidth}
        strokeCap="round"
        strokeJoin="round"
      />

      <Path
        path={centerPath}
        color="#E9DFC5"
        style="stroke"
        strokeWidth={1.2}
        strokeCap="round"
        strokeJoin="round"
        opacity={0.8}
      />
    </Group>
  );
}
