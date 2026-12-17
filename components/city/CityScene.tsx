import React from 'react';
import { StyleSheet, View } from 'react-native';

import type {
  CityBuilding,
  CityResident,
  CitySeason,
  CityTimeOfDay,
} from './CityTypes';
import CityCamera from './CityCamera';
import CityBlobtarLayer from './layers/CityBlobtarLayer';
import CityLandscape from './renderers/CityLandscape';

type Props = {
  season?: CitySeason;
  timeOfDay?: CityTimeOfDay;
  residents?: CityResident[];
  selectedResidentId?: string | null;
  focusRequest?: { id: string; nonce: number } | null;
  onBuildingPress?: (building: CityBuilding) => void;
  onResidentPress?: (resident: CityResident) => void;
  /** Tap on empty map (used to dismiss panels). */
  onMapPress?: () => void;
};

export default function CityScene({
  season = 'summer',
  timeOfDay = 'day',
  residents = [],
  selectedResidentId = null,
  focusRequest = null,
  onBuildingPress,
  onResidentPress,
  onMapPress,
}: Props) {
  return (
    <View style={styles.container}>
      <CityCamera>
        <CityLandscape
          season={season}
          timeOfDay={timeOfDay}
          residents={residents}
          onBuildingPress={onBuildingPress}
          onMapPress={onMapPress}
        />
        <CityBlobtarLayer
          residents={residents}
          selectedId={selectedResidentId}
          onResidentPress={onResidentPress}
          focusRequest={focusRequest}
        />
      </CityCamera>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
  },
});
