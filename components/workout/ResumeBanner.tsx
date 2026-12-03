import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { PauseCircle } from 'lucide-react-native';
import { Text } from '@/components/Text';
import { createStyles, palettes, radius, spacing, workout } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

interface ResumeBannerProps {
  visible: boolean;
  locked: boolean;
  onContinue: () => void;
  onFinish: () => void;
}

export function ResumeBanner({ visible, locked, onContinue, onFinish }: ResumeBannerProps): ReactElement | null {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  if (!visible) return null;
  return (
    <View style={styles.card} accessibilityRole="alert">
      <View style={styles.header}>
        <PauseCircle size={workout.statusIconSize} color={colors.primary} strokeWidth={2} />
        <Text variant="captionStrong" color={palettes.dark.ink}>
          Treino pausado
        </Text>
      </View>
      <Text variant="caption" color={palettes.dark.textSecondary}>
        O app foi fechado e pausamos seu treino. Toque em continuar quando estiver pronto.
      </Text>
      <View style={[styles.actions, locked && styles.disabled]}>
        <Pressable accessibilityRole="button" onPress={onFinish} style={[styles.action, styles.secondary]}>
          <Text variant="captionStrong" color={palettes.dark.ink}>
            Finalizar
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={onContinue} style={[styles.action, styles.primary]}>
          <Text variant="captionStrong" color={colors.onPrimary}>
            Continuar
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    card: {
      backgroundColor: palettes.dark.surface,
      borderRadius: radius.md,
      padding: spacing.lg,
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    disabled: {
      opacity: workout.disabledOpacity,
    },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    action: {
      minHeight: workout.topBarHeight,
      paddingHorizontal: spacing.xl,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondary: {
      borderWidth: 1,
      borderColor: palettes.dark.border,
    },
    primary: {
      backgroundColor: colors.primary,
    },
  }),
);
