import { useState, type ReactElement } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import type { ChartPoint } from '@/lib/activityDetail/derive';
import { sizes, spacing } from '@/theme';

interface AreaChartProps {
  points: readonly ChartPoint[];
  color: string;
  invert?: boolean;
  formatY: (value: number) => string;
  formatX: (value: number) => string;
  accessibilityLabel: string;
}

const MIN_POINTS = 2;

function buildPaths(points: readonly ChartPoint[], width: number, height: number, invert: boolean): { line: string; area: string } {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const spanX = Math.max(...xs) - minX || 1;
  const minY = Math.min(...ys);
  const spanY = Math.max(...ys) - minY || 1;
  const coords = points.map((point) => {
    const ratio = (point.y - minY) / spanY;
    const x = ((point.x - minX) / spanX) * width;
    const y = (invert ? ratio : 1 - ratio) * height;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = `M${coords.join(' L')}`;
  return { line, area: `${line} L${String(width)},${String(height)} L0,${String(height)} Z` };
}

export function AreaChart({ points, color, invert = false, formatY, formatX, accessibilityLabel }: AreaChartProps): ReactElement | null {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  if (points.length < MIN_POINTS) return null;
  const ys = points.map((point) => point.y);
  const top = invert ? Math.min(...ys) : Math.max(...ys);
  const bottom = invert ? Math.max(...ys) : Math.min(...ys);
  const first = points[0];
  const last = points.at(-1);
  const paths = width > 0 ? buildPaths(points, width, sizes.chartHeight, invert) : null;

  return (
    <View accessible accessibilityLabel={accessibilityLabel}>
      <View style={styles.plot}>
        <View
          style={styles.canvas}
          onLayout={(event: LayoutChangeEvent) => {
            setWidth(event.nativeEvent.layout.width);
          }}
        >
          {paths ? (
            <Svg width={width} height={sizes.chartHeight}>
              <Line x1={0} y1={0} x2={width} y2={0} stroke={colors.border} strokeWidth={sizes.hairline} />
              <Line x1={0} y1={sizes.chartHeight} x2={width} y2={sizes.chartHeight} stroke={colors.border} strokeWidth={sizes.hairline} />
              <Path d={paths.area} fill={color} fillOpacity={sizes.chartFillOpacity} />
              <Path d={paths.line} fill="none" stroke={color} strokeWidth={sizes.chartStroke} strokeLinejoin="round" />
            </Svg>
          ) : null}
        </View>
        <View style={styles.yAxis}>
          <Text variant="label" color={colors.textSecondary}>
            {formatY(top)}
          </Text>
          <Text variant="label" color={colors.textSecondary}>
            {formatY(bottom)}
          </Text>
        </View>
      </View>
      <View style={styles.xAxis}>
        <Text variant="label" color={colors.textSecondary}>
          {first ? formatX(first.x) : ''}
        </Text>
        <Text variant="label" color={colors.textSecondary}>
          {last ? formatX(last.x) : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  plot: {
    flexDirection: 'row',
    height: sizes.chartHeight,
  },
  canvas: {
    flex: 1,
  },
  yAxis: {
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginLeft: spacing.sm,
  },
  xAxis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
});
