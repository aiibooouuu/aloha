import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/contexts/theme-context';
import { createStyles } from './HomeStyles';
import { ACTIVITY_WEIGHT_POINTS, type ActivityWeight } from './homeModel';

export default function WeightDots({ weight }: { weight: ActivityWeight }) {
  const { tokens } = useTheme();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);
  const points = ACTIVITY_WEIGHT_POINTS[weight];

  return (
    <View
      style={styles.weightDots}
      accessibilityLabel={`Worth ${points} point${points > 1 ? 's' : ''} toward today's score`}
    >
      {[1, 2, 3].map((dot) => (
        <View
          key={dot}
          style={[styles.weightDot, dot <= points && styles.weightDotFilled]}
        />
      ))}
    </View>
  );
}

