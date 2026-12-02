import React from 'react';
import { Text, View } from 'react-native';
import { ClaySurface } from '@/components/ClaySurface';
import { useTheme } from '@/contexts/theme-context';
import { createStyles } from './HomeStyles';

type MetricCardProps = {
  label: string;
  value: string;
  detail: string;
  horizontal?: boolean;
  icon: React.ComponentType<{
    size?: number;
    strokeWidth?: number;
    color?: string;
  }>;
};

function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: MetricCardProps) {
  const { tokens } = useTheme();
  const styles = React.useMemo(() => createStyles(tokens), [tokens]);

  return (
    <ClaySurface outerStyle={styles.metricCardOuter} style={styles.metricCard}>
      <View style={styles.metricTopRow}>
        <ClaySurface
          tint={tokens.action}
          radius={14}
          style={styles.metricIconBadge}
        >
          <Icon
            size={18}
            strokeWidth={2.2}
            color={tokens.textPrimary}
          />
        </ClaySurface>

        <Text style={styles.metricDetail}>{detail}</Text>
      </View>

      <View style={styles.metricBottom}>
        <Text style={styles.metricValue}>{value}</Text>
        <Text style={styles.metricLabel}>{label.toUpperCase()}</Text>
      </View>
    </ClaySurface>
  );
}

export default MetricCard;