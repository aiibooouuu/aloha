
import React from 'react';
import {
  Canvas,
  Circle,
  Fill,
  RoundedRect,
} from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

export default function SkiaSmokeTest() {
  return (
    <View style={styles.container}>
      <Canvas style={styles.canvas}>
        <Fill color="#B8D7E8" />

        {/* Sun */}
        <Circle
          cx={180}
          cy={150}
          r={42}
          color="#FFE5A8"
        />

        {/* Building shadow */}
        <RoundedRect
          x={99}
          y={280}
          width={174}
          height={90}
          r={12}
          color="#718D80"
        />

        {/* Building */}
        <RoundedRect
          x={105}
          y={255}
          width={150}
          height={90}
          r={10}
          color="#D7A987"
        />

        {/* Roof */}
        <RoundedRect
          x={105}
          y={235}
          width={150}
          height={38}
          r={8}
          color="#A66D56"
        />

        {/* Door */}
        <RoundedRect
          x={165}
          y={295}
          width={28}
          height={50}
          r={4}
          color="#79513F"
        />

        {/* Tree */}
        <Circle
          cx={80}
          cy={400}
          r={27}
          color="#729A66"
        />
        <Circle
          cx={80}
          cy={400}
          r={15}
          color="#92B77B"
        />

        {/* Decorative tree */}
        <Circle
          cx={290}
          cy={420}
          r={22}
          color="#638B5A"
        />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#B8D7E8',
  },
  canvas: {
    flex: 1,
  },
});
