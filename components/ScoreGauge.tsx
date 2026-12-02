import React from 'react';
import Svg, { Line } from 'react-native-svg';
import { useTheme } from '@/contexts/theme-context';

export default function ScoreGauge({
  score,
  size = 260,
}: {
  score: number;
  size?: number;
}) {
  const { tokens } = useTheme();
  const center = size / 2;
  const outerRadius = size / 2 - 10;
  const innerRadius = outerRadius - 16;

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
    >
      {Array.from({ length: 100 }, (_, index) => {
        const angle = (index / 100) * 360 - 90;
        const radians = (angle * Math.PI) / 180;

        const x1 =
          center + innerRadius * Math.cos(radians);
        const y1 =
          center + innerRadius * Math.sin(radians);

        const x2 =
          center + outerRadius * Math.cos(radians);
        const y2 =
          center + outerRadius * Math.sin(radians);

        const active = index < score;

        return (
          <Line
            key={index}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={
              active
                ? tokens.action
                : tokens.borderMuted
            }
            strokeWidth={5}
            strokeLinecap="round"
          />
        );
      })}
    </Svg>
  );
}

