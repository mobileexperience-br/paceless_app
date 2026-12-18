import type { ReactElement, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Play } from 'lucide-react-native';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useStartWorkout } from '@/hooks/useStartWorkout';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { createStyles, fonts, layout, radius, shadows, sizes, spacing } from '@/theme';
import { corraJuntoEnabled } from '@/lib/featureFlags';

const LEFT_ROUTES = ['(home)', 'plan'] as const;
const VERTICAL_HIT_SLOP = { top: sizes.hitSlop, bottom: sizes.hitSlop };
const RIGHT_ROUTES: readonly string[] = corraJuntoEnabled ? ['activities', 'corra', 'profile'] : ['activities', 'profile'];

type TabBarProps = BottomTabBarProps;
type TabRoute = TabBarProps['state']['routes'][number];

function findRoute(state: TabBarProps['state'], name: string): TabRoute | undefined {
  return state.routes.find((route) => route.name === name);
}

interface TabItemProps {
  props: TabBarProps;
  name: string;
}

function TabItem({ props, name }: TabItemProps): ReactElement | null {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const route = findRoute(props.state, name);
  if (!route) return null;
  const descriptor = props.descriptors[route.key];
  if (!descriptor) return null;
  const focused = props.state.routes[props.state.index]?.key === route.key;
  const color = focused ? colors.primaryDeep : colors.textSecondary;
  const options = descriptor.options;
  const label = options.title ?? route.name;
  const icon: ReactNode = options.tabBarIcon?.({ focused, color, size: layout.tabIconSize });

  const onPress = (): void => {
    const event = props.emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!focused && !event.defaultPrevented) props.navigateToTab(route.key);
  };

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      hitSlop={VERTICAL_HIT_SLOP}
      onPress={onPress}
      style={styles.item}
    >
      {icon}
      <Text numberOfLines={1} style={[styles.label, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function StartButton(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { starting, startWorkout } = useStartWorkout();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={starting ? 'Verificando conexão' : 'Iniciar treino'}
      accessibilityState={{ disabled: starting, busy: starting }}
      disabled={starting}
      hitSlop={{ bottom: sizes.hitSlop }}
      onPress={() => {
        void startWorkout();
      }}
      style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
    >
      {starting ? (
        <ActivityIndicator size="small" color={colors.onPrimary} />
      ) : (
        <Play size={sizes.iconXl} color={colors.onPrimary} fill={colors.onPrimary} strokeWidth={0} />
      )}
    </Pressable>
  );
}

export function PlayTabBar(props: TabBarProps): ReactElement {
  const styles = useThemedStyles(makeStyles);
  const bottomInset = Math.max(props.insets.bottom, spacing.sm);
  const contentHeight = Math.max(layout.tabBarHeight, sizes.fab + sizes.fabLift);
  const barHeight = contentHeight + bottomInset;

  return (
    <View style={[styles.container, { height: barHeight + sizes.fabLift }]}>
      <View style={[styles.row, { top: sizes.fabLift, height: barHeight, paddingBottom: bottomInset }]}>
        <View style={[styles.group, { flex: LEFT_ROUTES.length }]}>
          {LEFT_ROUTES.map((name) => (
            <TabItem key={name} props={props} name={name} />
          ))}
        </View>
        <View style={corraJuntoEnabled ? styles.fabSlotFixed : styles.fabSlot} />
        <View style={[styles.group, { flex: corraJuntoEnabled ? LEFT_ROUTES.length : RIGHT_ROUTES.length }]}>
          {RIGHT_ROUTES.map((name) => (
            <TabItem key={name} props={props} name={name} />
          ))}
        </View>
      </View>
      <StartButton />
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    container: {
      position: 'relative',
    },
    row: {
      position: 'absolute',
      left: 0,
      right: 0,
      flexDirection: 'row',
      backgroundColor: colors.surface,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
    },
    item: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: sizes.micro,
    },
    label: {
      fontFamily: fonts.medium,
      fontSize: sizes.tabLabel,
    },
    fabSlot: {
      flex: 1,
    },
    fabSlotFixed: {
      width: sizes.fab + spacing.lg,
    },
    group: {
      flexDirection: 'row',
    },
    fab: {
      position: 'absolute',
      top: 0,
      left: '50%',
      marginLeft: -sizes.fab / 2,
      width: sizes.fab,
      height: sizes.fab,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.fab,
    },
    fabPressed: {
      backgroundColor: colors.primaryPressed,
    },
  }),
);
