import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { Circle, Group, Path, Skia } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';

import { gridToWorld, getCityWorldBounds } from '../CityCoordinates';

function polygon(points: { x: number; y: number }[]): SkPath {
  const path = Skia.PathBuilder.Make();

  if (!points.length) return path.build();

  path.moveTo(points[0].x, points[0].y);
  points.slice(1).forEach((point) => {
    path.lineTo(point.x, point.y);
  });
  path.close();

  return path.build();
}

type Props = {
  position?: { col: number; row: number };
};

export default function CityHome({
  position = { col: 5, row: 5 },
}: Props) {
  const { width, height } = useWindowDimensions();
  const bounds = getCityWorldBounds();

  const home = useMemo(() => {
    const scale = Math.min(
      (width * 0.92) / bounds.width,
      (height * 0.39) / bounds.height,
    );

    const project = (col: number, row: number) => {
      const point = gridToWorld({ col, row });
      return {
        x:
          width / 2 +
          (point.x - (bounds.minX + bounds.maxX) / 2) * scale,
        y: height * 0.49 + (point.y - bounds.minY) * scale,
      };
    };

    const footprint = [
      project(position.col, position.row),
      project(position.col + 5, position.row),
      project(position.col + 5, position.row + 4),
      project(position.col, position.row + 4),
    ];

    const center = project(position.col + 2.5, position.row + 2);
    const buildingWidth = 68 * scale;
    const buildingHeight = 49 * scale;

    const foundation = polygon([
      { x: center.x - buildingWidth * 0.62, y: center.y },
      { x: center.x, y: center.y - buildingHeight * 0.35 },
      { x: center.x + buildingWidth * 0.62, y: center.y },
      { x: center.x, y: center.y + buildingHeight * 0.35 },
    ]);

    const shadow = polygon([
      { x: center.x - buildingWidth * 0.7, y: center.y + 5 * scale },
      { x: center.x, y: center.y - buildingHeight * 0.35 + 5 * scale },
      { x: center.x + buildingWidth * 0.7, y: center.y + 5 * scale },
      { x: center.x, y: center.y + buildingHeight * 0.35 + 5 * scale },
    ]);

    const frontWall = polygon([
      { x: center.x - buildingWidth * 0.48, y: center.y },
      { x: center.x, y: center.y + buildingHeight * 0.26 },
      { x: center.x, y: center.y + buildingHeight * 1.15 },
      { x: center.x - buildingWidth * 0.48, y: center.y + buildingHeight * 0.88 },
    ]);

    const sideWall = polygon([
      { x: center.x, y: center.y + buildingHeight * 0.26 },
      { x: center.x + buildingWidth * 0.48, y: center.y },
      { x: center.x + buildingWidth * 0.48, y: center.y + buildingHeight * 0.88 },
      { x: center.x, y: center.y + buildingHeight * 1.15 },
    ]);

    const roof = polygon([
      { x: center.x - buildingWidth * 0.56, y: center.y },
      { x: center.x, y: center.y - buildingHeight * 0.52 },
      { x: center.x + buildingWidth * 0.56, y: center.y },
      { x: center.x, y: center.y + buildingHeight * 0.52 },
    ]);

    const door = polygon([
      { x: center.x - 5 * scale, y: center.y + 0.47 * buildingHeight },
      { x: center.x + 5 * scale, y: center.y + 0.47 * buildingHeight },
      { x: center.x + 5 * scale, y: center.y + 1.08 * buildingHeight },
      { x: center.x - 5 * scale, y: center.y + 1.08 * buildingHeight },
    ]);

    const windowLeft = polygon([
      { x: center.x - 27 * scale, y: center.y + 0.30 * buildingHeight },
      { x: center.x - 17 * scale, y: center.y + 0.50 * buildingHeight },
      { x: center.x - 17 * scale, y: center.y + 0.76 * buildingHeight },
      { x: center.x - 27 * scale, y: center.y + 0.57 * buildingHeight },
    ]);

    const windowRight = polygon([
      { x: center.x + 17 * scale, y: center.y + 0.50 * buildingHeight },
      { x: center.x + 27 * scale, y: center.y + 0.30 * buildingHeight },
      { x: center.x + 27 * scale, y: center.y + 0.57 * buildingHeight },
      { x: center.x + 17 * scale, y: center.y + 0.76 * buildingHeight },
    ]);

    return {
      footprint: polygon(footprint),
      foundation,
      shadow,
      frontWall,
      sideWall,
      roof,
      door,
      windowLeft,
      windowRight,
      scale,
      center,
    };
  }, [width, height, bounds, position]);

  return (
    <Group>
      {/* Garden footprint */}
      <Path path={home.footprint} color="#7FA66E" />

      {/* Garden decoration */}
      <Circle
        cx={home.center.x - 38 * home.scale}
        cy={home.center.y + 4 * home.scale}
        r={7 * home.scale}
        color="#5F8D55"
      />
      <Circle
        cx={home.center.x + 38 * home.scale}
        cy={home.center.y + 4 * home.scale}
        r={7 * home.scale}
        color="#5F8D55"
      />

      {/* Building shadow */}
      <Path path={home.shadow} color="#455C42" opacity={0.3} />

      {/* Raised foundation */}
      <Path path={home.foundation} color="#8E9C7A" />

      {/* House walls */}
      <Path path={home.frontWall} color="#D9A47F" />
      <Path path={home.sideWall} color="#BD8769" />

      {/* Roof */}
      <Path path={home.roof} color="#A96851" />

      {/* Front door */}
      <Path path={home.door} color="#714B39" />

      {/* Windows */}
      <Path path={home.windowLeft} color="#9BCBD0" />
      <Path path={home.windowRight} color="#9BCBD0" />

      {/* Window highlights */}
      <Circle
        cx={home.center.x - 21 * home.scale}
        cy={home.center.y + 0.43 * 49 * home.scale}
        r={1.6 * home.scale}
        color="#E9F4E5"
      />
    </Group>
  );
}
