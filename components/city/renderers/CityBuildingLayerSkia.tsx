
import React, { useMemo } from 'react';
import { Group } from '@shopify/react-native-skia';

import { CITY_BUILDINGS } from '../data/cityBuildings';
import CityBuildingSkia from './CityBuildingSkia';

export default function CityBuildingLayerSkia() {
  const buildings = useMemo(
    () =>
      [...CITY_BUILDINGS]
        .filter(
          (building) =>
            building.kind !== 'square' &&
            building.kind !== 'garden',
        )
        .sort(
          (a, b) =>
            a.position.col +
            a.position.row -
            (b.position.col + b.position.row),
        ),
    [],
  );

  return (
    <Group>
      {buildings.map((building) => (
        <CityBuildingSkia
          key={building.id}
          building={building}
        />
      ))}
    </Group>
  );
}
