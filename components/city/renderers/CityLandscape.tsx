import React, { memo, useCallback, useEffect, useMemo, useRef } from 'react';
import { useDerivedValue } from 'react-native-reanimated';
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Canvas, Fill, Group } from '@shopify/react-native-skia';

import { CITY_CONFIG, CITY_PALETTES } from '../CityConfig';
import { gridToWorld, worldToGrid } from '../CityCoordinates';
import { CITY_ALL_BUILDINGS, CITY_BUILDINGS } from '../data/cityBuildings';
import { useCityCameraContext } from '../hooks/useCityCamera';
import { getBaseView } from '../CityViewport';
import type {
  CityBuilding,
  CityDepthItem,
  CityResident,
  CitySeason,
  CityTimeOfDay,
} from '../CityTypes';
import { CityAtmosphereOverlay, CityWorldLighting } from '../rendering/CityLighting';
import CityWeatherEffects from '../rendering/CityWeatherEffects';
import type { P } from '../rendering/skiaUtils';
import CityTerrain from './CityTerrain';
import CityRoads from './CityRoads';
import CityPaths from './CityPaths';
import CityGroundVegetation, {
  CityBoundaryForest,
  getVegetationDepthItems,
} from './CityVegetation';
import CityBuildingDetails from './CityBuildingDetails';
import { getTownBuildingDepthItems } from './CityTownBuildings';
import {
  CityPocketParks,
  getNeighbourhoodDepthItems,
} from './CityNeighbourhoodLandmarks';
import { getCityLifeDepthItems } from './CityLife';
import CityFlatLandmarkDecorations, {
  getLandmarkPropDepthItems,
} from './CityLandmarkDecorations';

type Props = {
  season?: CitySeason;
  timeOfDay?: CityTimeOfDay;
  residents?: CityResident[];
  reducedMotion?: boolean;
  animationIntensity?: number;
  onBuildingPress?: (building: CityBuilding) => void;
  onMapPress?: () => void;
};

const FLAT_KINDS = new Set(['garden', 'square']);

function hitBuilding(world: P): CityBuilding | undefined {
  const ordered = [...CITY_ALL_BUILDINGS]
    .filter((b) => b.interactive)
    .sort(
      (a, b) =>
        b.position.col +
        b.width +
        b.position.row +
        b.depth -
        (a.position.col + a.width + a.position.row + a.depth),
    );

  for (const b of ordered) {
    const h = b.height * 22;
    for (const lift of [0, h * 0.5, h]) {
      const gp = worldToGrid({ x: world.x, y: world.y + lift });
      if (
        gp.col >= b.position.col &&
        gp.col <= b.position.col + b.width &&
        gp.row >= b.position.row &&
        gp.row <= b.position.row + b.depth
      ) {
        return b;
      }
    }
  }
  return undefined;
}

function CityLandscape({
  season = 'summer',
  timeOfDay = 'day',
  residents,
  reducedMotion = false,
  animationIntensity = 1,
  onBuildingPress,
  onMapPress,
}: Props) {
  const { tx, ty, scale, size, centerOn } = useCityCameraContext();
  const palette = CITY_PALETTES[season];
  const didFocusFountain = useRef(false);

  // Focus directly on the central Aloha Square Fountain when opening the city
  useEffect(() => {
    if (size.width > 0 && !didFocusFountain.current) {
      didFocusFountain.current = true;
      const fountainWorld = gridToWorld({ col: 15.5, row: 12.0 });
      centerOn(fountainWorld, CITY_CONFIG.initialZoom);
    }
  }, [size.width, centerOn]);

  const view = useMemo(() => getBaseView(size.width, size.height), [size.width, size.height]);

  const transform = useDerivedValue(
    () => [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
      { translateX: view.tx },
      { translateY: view.ty },
      { scale: view.scale },
    ],
    [view.tx, view.ty, view.scale],
  );

  const onPress = useCallback(
    (e: GestureResponderEvent) => {
      if (size.width === 0) return;
      const { locationX, locationY } = e.nativeEvent;
      const cs = scale.value;
      const bx = (locationX - tx.value) / cs;
      const by = (locationY - ty.value) / cs;
      const hit = hitBuilding({
        x: (bx - view.tx) / view.scale,
        y: (by - view.ty) / view.scale,
      });
      if (!hit) {
        onMapPress?.();
        return;
      }
      const centre = gridToWorld({
        col: hit.position.col + hit.width / 2,
        row: hit.position.row + hit.depth / 2,
      });
      centerOn({ x: centre.x, y: centre.y - (hit.height * 22) / 2 }, Math.max(cs, 3.0));
      onBuildingPress?.(hit);
    },
    [onBuildingPress, onMapPress, centerOn, size.width, scale, tx, ty, view],
  );

  const depthItems = useMemo<CityDepthItem[]>(() => {
    const tallBuildings: CityDepthItem[] = CITY_BUILDINGS.filter(
      (b) => !FLAT_KINDS.has(b.kind),
    ).map((b) => ({
      key: b.id,
      depth: b.position.col + b.width + b.position.row + b.depth,
      node: (
        <CityBuildingDetails
          building={b}
          season={season}
          timeOfDay={timeOfDay}
          residents={residents}
        />
      ),
    }));

    const townBuildings = getTownBuildingDepthItems(season, timeOfDay);
    const neighbourhoodLandmarks = getNeighbourhoodDepthItems(season, timeOfDay);
    const cityLife = getCityLifeDepthItems(season, timeOfDay);
    const vegetation = getVegetationDepthItems(season, timeOfDay);
    const props = getLandmarkPropDepthItems(timeOfDay);

    return [
      ...tallBuildings,
      ...townBuildings,
      ...neighbourhoodLandmarks,
      ...cityLife,
      ...vegetation,
      ...props,
    ].sort((a, b) => a.depth - b.depth);
  }, [season, timeOfDay, residents]);

  return (
    <View style={styles.container}>
      {size.width > 0 && (
        <Pressable style={StyleSheet.absoluteFill} onPress={onPress}>
          <Canvas style={styles.canvas}>
            <Fill color={palette.grassDark} />

            <Group transform={transform}>
              <CityTerrain season={season} />
              <CityRoads season={season} />
              <CityPaths season={season} />
              <CityPocketParks season={season} />
              <CityFlatLandmarkDecorations season={season} timeOfDay={timeOfDay} />
              <CityGroundVegetation season={season} />

              {depthItems.map((it) => (
                <Group key={it.key}>{it.node}</Group>
              ))}

              <CityBoundaryForest season={season} />
              <CityWorldLighting
                timeOfDay={timeOfDay}
                reducedMotion={reducedMotion}
                animationIntensity={animationIntensity}
              />
            </Group>

            <CityWeatherEffects
              season={season}
              timeOfDay={timeOfDay}
              width={size.width}
              height={size.height}
              reducedMotion={reducedMotion}
              animationIntensity={animationIntensity}
            />

            <CityAtmosphereOverlay
              season={season}
              timeOfDay={timeOfDay}
              width={size.width}
              height={size.height}
            />
          </Canvas>
        </Pressable>
      )}
    </View>
  );
}

export default memo(CityLandscape);

const styles = StyleSheet.create({
  container: { flex: 1, width: '100%', overflow: 'hidden' },
  canvas: { flex: 1 },
});
