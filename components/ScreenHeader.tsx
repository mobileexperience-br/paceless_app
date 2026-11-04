import { type ReactNode, type ReactElement } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { useRouter, type Href } from 'expo-router';
import { Text } from './Text';
import { layout, palettes, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import { MIN_TOUCH_TARGET } from './touch';

interface ScreenHeaderProps {
  title?: string;
  centerLabel?: string;
  showBack?: boolean;
  onBack?: () => void;
  fallbackHref?: Href;
  trailing?: ReactNode;
  dark?: boolean;
  style?: ViewStyle;
}

export function ScreenHeader({
  title,
  centerLabel,
  showBack,
  onBack,
  fallbackHref = '/',
  trailing,
  dark,
  style,
}: ScreenHeaderProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const tint = dark ? palettes.dark.ink : colors.ink;

  return (
    <View style={[styles.container, style]}>
      <View style={styles.bar}>
        {centerLabel ? (
          <View style={styles.centerLabel}>
            <Text variant="body" center color={tint}>
              {centerLabel}
            </Text>
          </View>
        ) : null}

        {showBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={sizes.hitSlop}
            style={styles.backButton}
            onPress={onBack ?? ((): void => {
              if (router.canGoBack()) router.back();
              else router.replace(fallbackHref);
            })}
          >
            <ArrowLeft size={sizes.iconLg} color={tint} strokeWidth={sizes.iconStroke} />
          </Pressable>
        ) : null}

        <View style={styles.spacer} />
        {trailing}
      </View>

      {title ? (
        <Text variant="title2" color={tint} style={styles.title}>
          {title}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: layout.screenPadding,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: layout.headerHeight,
    gap: spacing.md,
  },
  backButton: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    zIndex: 1,
  },
  centerLabel: {
    position: 'absolute',
    left: 0,
    right: 0,
    pointerEvents: 'none',
  },
  spacer: {
    flex: 1,
  },
  title: {
    marginTop: spacing.sm,
    marginBottom: layout.titleGap,
  },
});
