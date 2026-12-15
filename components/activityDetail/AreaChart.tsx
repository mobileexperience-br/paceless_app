import { useEffect, useId, useState, type ReactElement } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { Text } from '@/components/Text';
import { useTheme } from '@/hooks/useTheme';
import { buildChartGeometry } from '@/lib/activityDetail/chartGeometry';
import type { ChartPoint } from '@/lib/activityDetail/derive';
import { averageY, ticks } from '@/lib/activityDetail/insights';
import { motion, sizes, spacing } from '@/theme';

interface AreaChartProps {
  points: readonly ChartPoint[];
  color: string;
  invert?: boolean;
  formatY: (value: number) => string;
  formatX: (value: number) => string;
  describe: (min: number, max: number, average: number) => string;
}

const MIN_POINTS = 2;
const X_TICKS = 4;
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function AreaChart({ points, color, invert = false, formatY, formatX, describe }: AreaChartProps): ReactElement | null {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const gradientId = `fill${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [width, setWidth] = useState(0);
  const draw = useSharedValue(reduced ? 1 : 0);
  const fill = useSharedValue(reduced ? 1 : 0);
  const ready = width > 0;

  useEffect(() => {
    if (!ready) return;
    if (reduced) {
      draw.value = 1;
      fill.value = 1;
      return;
    }
    draw.value = withDelay(motion.chartDelay, withTiming(1, { duration: motion.chart, easing: Easing.out(Easing.cubic) }));
    fill.value = withDelay(motion.areaDelay, withTiming(1, { duration: motion.areaDuration }));
  }, [ready, reduced, draw, fill]);

  const geometry = ready && points.length >= MIN_POINTS ? buildChartGeometry(points, width, sizes.chartHeight, invert) : null;
  const length = geometry?.length ?? 0;
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - draw.value) }));
  const areaProps = useAnimatedProps(() => ({ opacity: fill.value }));

  if (points.length < MIN_POINTS) return null;
  const ys = points.map((point) => point.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const average = averageY(points) ?? min;
  const yTicks = ticks(min, max, sizes.chartGridLines);
  const yLabels = invert ? yTicks : [...yTicks].reverse();
  const firstX = points[0]?.x ?? 0;
  const lastX = points.at(-1)?.x ?? 0;
  const xTicks = ticks(firstX, lastX, X_TICKS);
  const grid = ticks(0, sizes.chartHeight, sizes.chartGridLines);

  return (
    <View accessible accessibilityLabel={describe(min, max, average)}>
      <View style={styles.plot}>
        <View
          style={styles.canvas}
          onLayout={(event: LayoutChangeEvent) => {
            setWidth(event.nativeEvent.layout.width);
          }}
        >
          {geometry ? (
            <Svg width={width} height={sizes.chartHeight}>
              <Defs>
                <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={color} stopOpacity={sizes.chartFillTop} />
                  <Stop offset="1" stopColor={color} stopOpacity={sizes.chartFillBottom} />
                </LinearGradient>
              </Defs>
              {grid.map((y) => (
                <Line key={`g${String(y)}`} x1={0} y1={y} x2={width} y2={y} stroke={colors.border} strokeWidth={sizes.hairline} strokeDasharray={sizes.chartGridDash} />
              ))}
              <AnimatedPath d={geometry.area} fill={`url(#${gradientId})`} animatedProps={areaProps} />
              <AnimatedPath
                d={geometry.line}
                fill="none"
                stroke={color}
                strokeWidth={sizes.chartStroke}
                strokeLinejoin="round"
                strokeDasharray={`${String(length)} ${String(length)}`}
                animatedProps={lineProps}
              />
              <Line
                x1={0}
                y1={geometry.averageOffset}
                x2={width}
                y2={geometry.averageOffset}
                stroke={colors.borderStrong}
                strokeWidth={sizes.hairline}
                strokeDasharray={sizes.chartAvgDash}
              />
            </Svg>
          ) : null}
          {geometry ? (
            <Text variant="axis" color={colors.textSecondary} style={[styles.average, { top: geometry.averageOffset }]}>
              {`méd ${formatY(average)}`}
            </Text>
          ) : null}
        </View>
        <View style={styles.yAxis}>
          {yLabels.map((value, index) => (
            <Text key={`y${String(index)}`} variant="axis" color={colors.textSecondary}>
              {formatY(value)}
            </Text>
          ))}
        </View>
      </View>
      <View style={styles.xAxis}>
        {xTicks.map((value, index) => (
          <Text key={`x${String(index)}`} variant="axis" color={colors.textSecondary}>
            {formatX(value)}
          </Text>
        ))}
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
  average: {
    position: 'absolute',
    left: spacing.xs,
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
