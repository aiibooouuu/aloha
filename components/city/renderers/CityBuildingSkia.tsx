import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  Circle,
  Group,
  Path,
  Skia,
  type SkPath,
} from '@shopify/react-native-skia';

import type { CityBuilding } from '../CityTypes';
import {
  gridToWorld,
  getCityWorldBounds,
} from '../CityCoordinates';

type Point = { x: number; y: number };

type Props = {
  building: CityBuilding;
};

function makePolygon(points: Point[]): SkPath {
  const path = Skia.PathBuilder.Make();

  if (!points.length) return path.build();

  path.moveTo(points[0].x, points[0].y);

  for (let index = 1; index < points.length; index++) {
    path.lineTo(points[index].x, points[index].y);
  }

  path.close();
  return path.build();
}

export default function CityBuildingSkia({ building }: Props) {
  const { width, height } = useWindowDimensions();
  const bounds = getCityWorldBounds();

  const geometry = useMemo(() => {
    const scale = Math.min(
      (width * 0.92) / bounds.width,
      (height * 0.39) / bounds.height,
    );

    const project = (col: number, row: number): Point => {
      const world = gridToWorld({ col, row });

      return {
        x:
          width / 2 +
          (world.x - (bounds.minX + bounds.maxX) / 2) * scale,
        y: height * 0.49 + (world.y - bounds.minY) * scale,
      };
    };

    const { col, row } = building.position;
    const w = building.width;
    const d = building.depth;

    const ground = [
      project(col, row),
      project(col + w, row),
      project(col + w, row + d),
      project(col, row + d),
    ];

    const buildingHeight = building.height * 22 * scale;

    const roof = ground.map((point) => ({
      x: point.x,
      y: point.y - buildingHeight,
    }));

    const [a, b, c, dPoint] = ground;
    const [ra, rb, rc, rd] = roof;

    const shadow = makePolygon([
      { x: dPoint.x - 5 * scale, y: dPoint.y + 5 * scale },
      { x: c.x + 5 * scale, y: c.y + 5 * scale },
      { x: b.x + 5 * scale, y: b.y + 5 * scale },
      { x: a.x + 5 * scale, y: a.y + 5 * scale },
    ]);

    const leftWall = makePolygon([a, dPoint, rd, ra]);
    const rightWall = makePolygon([a, b, rb, ra]);
    const roofPath = makePolygon([ra, rb, rc, rd]);

    const doorWidth = Math.max(5, 11 * scale);
    const doorHeight = Math.max(8, buildingHeight * 0.55);

    const door = makePolygon([
      {
        x: a.x - doorWidth / 2,
        y: a.y - doorHeight,
      },
      {
        x: a.x + doorWidth / 2,
        y: a.y - doorHeight,
      },
      {
        x: a.x + doorWidth / 2,
        y: a.y,
      },
      {
        x: a.x - doorWidth / 2,
        y: a.y,
      },
    ]);

    const windowSize = Math.max(4, 9 * scale);

    const leftWindow = makePolygon([
      {
        x: a.x - windowSize * 1.5,
        y: a.y - buildingHeight * 0.72,
      },
      {
        x: a.x - windowSize * 0.5,
        y: a.y - buildingHeight * 0.72,
      },
      {
        x: a.x - windowSize * 0.5,
        y: a.y - buildingHeight * 0.45,
      },
      {
        x: a.x - windowSize * 1.5,
        y: a.y - buildingHeight * 0.45,
      },
    ]);

    const rightWindow = makePolygon([
      {
        x: a.x + windowSize * 0.5,
        y: a.y - buildingHeight * 0.72,
      },
      {
        x: a.x + windowSize * 1.5,
        y: a.y - buildingHeight * 0.72,
      },
      {
        x: a.x + windowSize * 1.5,
        y: a.y - buildingHeight * 0.45,
      },
      {
        x: a.x + windowSize * 0.5,
        y: a.y - buildingHeight * 0.45,
      },
    ]);

    const roofHighlight = makePolygon([
      ra,
      {
        x: (ra.x + rb.x) / 2,
        y: (ra.y + rb.y) / 2,
      },
      rd,
    ]);

    return {
      shadow,
      leftWall,
      rightWall,
      roofPath,
      roofHighlight,
      door,
      leftWindow,
      rightWindow,
      center: {
        x: (ra.x + rb.x + rc.x + rd.x) / 4,
        y: (ra.y + rb.y + rc.y + rd.y) / 4,
      },
      scale,
    };
  }, [building, width, height, bounds]);

  const isLowStructure =
    building.kind === 'garden' || building.kind === 'square';

  if (isLowStructure) return null;

  return (
    <Group>
      {/* Ground shadow */}
      <Path
        path={geometry.shadow}
        color="#49382B"
        opacity={0.16}
      />

      {/* Building walls */}
      <Path
        path={geometry.leftWall}
        color={building.color}
        style="fill"
      />

      <Path
        path={geometry.rightWall}
        color={building.accentColor}
        style="fill"
      />

      {/* Wall outlines */}
      <Path
        path={geometry.leftWall}
        color="#6D5140"
        style="stroke"
        strokeWidth={1}
      />

      <Path
        path={geometry.rightWall}
        color="#6D5140"
        style="stroke"
        strokeWidth={1}
      />

      {/* Roof */}
      <Path
        path={geometry.roofPath}
        color={building.roofColor}
      />

      <Path
        path={geometry.roofPath}
        color="#76523F"
        style="stroke"
        strokeWidth={1.5}
      />

      <Path
        path={geometry.roofHighlight}
        color="#FFFFFF"
        opacity={0.13}
      />

      {/* Door */}
      <Path
        path={geometry.door}
        color="#78513C"
      />

      {/* Windows */}
      <Path
        path={geometry.leftWindow}
        color="#A8D2D5"
      />

      <Path
        path={geometry.rightWindow}
        color="#A8D2D5"
      />

      {/* Roof ornament */}
      <Circle
        cx={geometry.center.x}
        cy={geometry.center.y}
        r={3 * geometry.scale}
        color="#F3D7A8"
      />
    </Group>
  );
}
