import type { ReactElement } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { Pause, Play, Square } from "lucide-react-native";
import { Text } from "@/components/Text";
import { createStyles, palettes, radius, spacing, workout } from "@/theme";
import { AnimatedLockIcon } from "./AnimatedLockIcon";
import { useTheme, useThemedStyles } from "@/hooks/useTheme";
import type { WorkoutLock } from "@/hooks/useWorkoutLock";
import { guardLocked, LOCKED_MESSAGE } from "@/lib/workoutLock";
import { useLockHold } from "@/hooks/useLockHold";

interface WorkoutControlsProps {
  paused: boolean;
  lock: WorkoutLock;
  onTogglePause: () => void;
  onStop: () => void;
}

export function WorkoutControls({
  paused,
  lock,
  onTogglePause,
  onStop,
}: WorkoutControlsProps): ReactElement {
  const { locked, notice, shake, toggleLock: onToggleLock, onLockedPress } = lock;
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const PlayPauseIcon = paused ? Play : Pause;
  const { fillOpacity, startHold, cancelHold, onLockPress } = useLockHold(locked, onToggleLock);

  return (
    <View>
      <View style={styles.row}>
        <View style={styles.lockSlot}>
          {locked && !notice ? (
            <Text variant="caption" center numberOfLines={2} color={palettes.dark.textSecondary} style={styles.hint}>
              Segure para desbloquear
            </Text>
          ) : null}
          <Animated.View style={{ transform: [{ translateX: shake }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              locked ? "Desbloquear controles" : "Bloquear controles"
            }
            accessibilityHint={
              locked ? "Segure por um segundo para desbloquear" : undefined
            }
            accessibilityState={{ selected: locked }}
            onPress={onLockPress}
            onPressIn={startHold}
            onPressOut={cancelHold}
            style={styles.secondary}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                styles.holdFill,
                { backgroundColor: colors.primary, opacity: fillOpacity },
              ]}
            />
            <AnimatedLockIcon
              locked={locked}
              size={workout.secondaryIconSize}
              strokeWidth={1.75}
              lockedColor={colors.primary}
              unlockedColor={palettes.dark.ink}
            />
          </Pressable>
          </Animated.View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={paused ? "Retomar treino" : "Pausar treino"}
          accessibilityState={{ disabled: locked }}
          accessibilityHint={locked ? LOCKED_MESSAGE : undefined}
          onPress={guardLocked(locked, onTogglePause, onLockedPress)}
          style={[styles.primary, locked && styles.disabled]}
        >
          <PlayPauseIcon
            size={workout.primaryIconSize}
            color={colors.onPrimary}
            fill={colors.onPrimary}
            strokeWidth={0}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Parar treino"
          accessibilityState={{ disabled: locked }}
          accessibilityHint={locked ? LOCKED_MESSAGE : undefined}
          onPress={guardLocked(locked, onStop, onLockedPress)}
          style={[styles.secondary, locked && styles.disabled]}
        >
          <Square
            size={workout.stopIconSize}
            color={palettes.dark.ink}
            fill={palettes.dark.ink}
            strokeWidth={0}
          />
        </Pressable>
      </View>
      {notice ? (
        <Text variant="caption" center color={palettes.dark.ink} style={styles.notice} accessibilityLiveRegion="polite">
          {LOCKED_MESSAGE}
        </Text>
      ) : null}
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    secondary: {
      width: workout.secondaryControlSize,
      height: workout.secondaryControlSize,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: palettes.dark.border,
      alignItems: "center",
      justifyContent: "center",
    },
    holdFill: {
      ...StyleSheet.absoluteFill,
      borderRadius: radius.full,
    },
    lockSlot: {
      width: workout.secondaryControlSize,
      alignItems: "center",
    },
    hint: {
      position: "absolute",
      top: workout.secondaryControlSize + spacing.xs,
      left: 0,
      width: workout.primaryControlSize,
    },
    notice: {
      position: "absolute",
      top: workout.secondaryControlSize + workout.primaryControlSize / 2,
      left: 0,
      right: 0,
    },
    primary: {
      width: workout.primaryControlSize,
      height: workout.primaryControlSize,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    disabled: {
      opacity: workout.disabledOpacity,
    },
  }),
);
