import React, { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  Circle,
  Group,
  Path,
  Skia,
} from '@shopify/react-native-skia';

import {
  gridToWorld,
  getCityWorldBounds,
} from '../CityCoordinates';

type Point = {
  x: number;
  y: number;
};

function polygon(points: Point[]) {
  const path = Skia.PathBuilder.Make();

  if (!points.length) return path.build();

  path.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length; i++) {
    path.lineTo(points[i].x, points[i].y);
  }

  path.close();
  return path.build();
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number) {
  const points: Point[] = [];

  for (let i = 0; i < 32; i++) {
    const angle = (Math.PI * 2 * i) / 32;

    points.push({
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    });
  }

  return polygon(points);
}

export default function CityPlaza() {
  const { width, height } = useWindowDimensions();
  const bounds = getCityWorldBounds();

  const plaza = useMemo(() => {
    const scale = Math.min(
      (width * 0.92) / bounds.width,
      (height * 0.39) / bounds.height,
    );

    const project = (point: { col: number; row: number }) => {
      const world = gridToWorld(point);

      return {
        x:
          width / 2 +
          (world.x - (bounds.minX + bounds.maxX) / 2) * scale,
        y: height * 0.49 + (world.y - bounds.minY) * scale,
      };
    };

    const tilePath = Skia.PathBuilder.Make();
    const borderPath = Skia.PathBuilder.Make();

    // Plaza footprint: 8 columns × 6 rows.
    const startCol = 12;
    const endCol = 20;
    const startRow = 9;
    const endRow = 15;

    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const points = [
          project({ col, row }),
          project({ col: col + 1, row }),
          project({ col: col + 1, row: row + 1 }),
          project({ col, row: row + 1 }),
        ];

        tilePath.addPath(polygon(points));
      }
    }

    borderPath.addPath(
      polygon([
        project({ col: startCol, row: startRow }),
        project({ col: endCol, row: startRow }),
        project({ col: endCol, row: endRow }),
        project({ col: startCol, row: endRow }),
      ]),
    );

    const center = project({ col: 16, row: 12 });

    const fountainOuter = ellipsePath(
      center.x,
      center.y,
      18 * scale,
      10 * scale,
    );

    const fountainInner = ellipsePath(
      center.x,
      center.y - 2 * scale,
      12 * scale,
      6.5 * scale,
    );

    const water = ellipsePath(
      center.x,
      center.y - 3 * scale,
      8 * scale,
      4.2 * scale,
    );

    const fountainHighlight = ellipsePath(
      center.x - 3 * scale,
      center.y - 5 * scale,
      2.5 * scale,
      1.2 * scale,
    );

    const flowerBeds = [
      { col: 13.2, row: 10.2 },
      { col: 18.8, row: 10.2 },
      { col: 13.2, row: 13.8 },
      { col: 18.8, row: 13.8 },
    ].map((point) => project(point));

    const benches = [
      project({ col: 15, row: 9.8 }),
      project({ col: 17, row: 14.2 }),
      project({ col: 12.8, row: 12 }),
      project({ col: 19.2, row: 12 }),
    ];

    const benchPaths = benches.map((point) =>
      polygon([
        { x: point.x - 7 * scale, y: point.y },
        { x: point.x + 7 * scale, y: point.y },
        { x: point.x + 7 * scale, y: point.y + 3 * scale },
        { x: point.x - 7 * scale, y: point.y + 3 * scale },
      ]),
    );

    const treePositions = [
      project({ col: 12.8, row: 9.8 }),
      project({ col: 19.2, row: 9.8 }),
      project({ col: 12.8, row: 14.2 }),
      project({ col: 19.2, row: 14.2 }),
    ];

    return {
      tilePath: tilePath.build(),
      borderPath: borderPath.build(),
      fountainOuter,
      fountainInner,
      water,
      fountainHighlight,
      flowerBeds,
      benchPaths,
      treePositions,
      scale,
    };
  }, [width, height, bounds]);

  return (
    <Group>
      {/* Paved plaza */}
      <Path
        path={plaza.tilePath}
        color="#D7C8A9"
      />

      {/* Paving border */}
      <Path
        path={plaza.borderPath}
        color="#A88F70"
        style="stroke"
        strokeWidth={2}
      />

      {/* Fountain shadow and stone base */}
      <Path
        path={plaza.fountainOuter}
        color="#9C907E"
      />

      <Path
        path={plaza.fountainInner}
        color="#D9D0BB"
      />

      {/* Fountain water */}
      <Path
        path={plaza.water}
        color="#75B9C8"
      />

      <Path
        path={plaza.fountainHighlight}
        color="#D5F1E8"
      />

      {/* Flower beds */}
      {plaza.flowerBeds.map((point, index) => (
        <Group key={`flower-${index}`}>
          <Circle
            cx={point.x}
            cy={point.y}
            r={5 * plaza.scale}
            color="#658D56"
          />
          <Circle
            cx={point.x - 2 * plaza.scale}
            cy={point.y - 1 * plaza.scale}
            r={2.2 * plaza.scale}
            color="#E9A1A0"
          />
          <Circle
            cx={point.x + 2 * plaza.scale}
            cy={point.y + 1 * plaza.scale}
            r={2 * plaza.scale}
            color="#F4D58C"
          />
        </Group>
      ))}

      {/* Benches */}
      {plaza.benchPaths.map((path, index) => (
        <Path
          key={`bench-${index}`}
          path={path}
          color="#936B4E"
        />
      ))}

      {/* Decorative trees */}
      {plaza.treePositions.map((point, index) => (
        <Group key={`tree-${index}`}>
          <Circle
            cx={point.x}
            cy={point.y + 5 * plaza.scale}
            r={5 * plaza.scale}
            color="#806347"
          />
          <Circle
            cx={point.x}
            cy={point.y}
            r={10 * plaza.scale}
            color="#557D50"
          />
          <Circle
            cx={point.x - 2 * plaza.scale}
            cy={point.y - 2 * plaza.scale}
            r={6 * plaza.scale}
            color="#80A66B"
          />
        </Group>
      ))}
    </Group>
  );
}
