import { useEffect, useState, type ReactElement } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from './Text';
import { createStyles, layout, motion, radius, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

interface SegmentedTabsProps {
  items: readonly string[];
  value: string;
  onChange: (value: string) => void;
  scrollable?: boolean;
  style?: ViewStyle;
}

interface TabLayout {
  x: number;
  width: number;
}

export function SegmentedTabs({ items, value, onChange, scrollable = false, style }: SegmentedTabsProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduced = useReducedMotion();
  const [layouts, setLayouts] = useState<Record<string, TabLayout>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const current = layouts[value];

  useEffect(() => {
    if (!current) return;
    const config = { duration: reduced ? 0 : motion.base, easing: motion.standard };
    x.set(withTiming(current.x, config));
    width.set(withTiming(current.width, config));
  }, [current, reduced, x, width]);

  const indicator = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: x.value }] }));

  const row = (
    <View style={[styles.row, scrollable && styles.scrollRow]}>
      {items.map((item) => {
        const active = item === value;
        return (
          <Pressable
            key={item}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => { onChange(item); }}
            onLayout={(event: LayoutChangeEvent) => {
              const { x: left, width: size } = event.nativeEvent.layout;
              setLayouts((previous) => ({ ...previous, [item]: { x: left, width: size } }));
            }}
            style={[styles.tab, !scrollable && styles.tabFill]}
          >
            <Text variant={active ? 'captionStrong' : 'caption'} numberOfLines={1} color={active ? colors.primaryDeep : colors.textSecondary}>
              {item}
            </Text>
          </Pressable>
        );
      })}
      <Animated.View style={[styles.indicator, { backgroundColor: colors.primaryDeep }, indicator]} />
    </View>
  );

  if (!scrollable) return <View style={[styles.container, style]}>{row}</View>;
  return (
    <View style={[styles.container, style]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {row}
      </ScrollView>
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    container: {
      borderBottomWidth: sizes.hairline,
      borderBottomColor: colors.border,
    },
    row: {
      flexDirection: 'row',
    },
    scrollRow: {
      gap: spacing.sm,
    },
    scrollContent: {
      paddingHorizontal: layout.screenPadding,
    },
    tab: {
      alignItems: 'center',
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
    },
    tabFill: {
      flex: 1,
    },
    indicator: {
      position: 'absolute',
      left: 0,
      bottom: 0,
      height: sizes.tabIndicator,
      borderRadius: radius.full,
    },
  }),
);
