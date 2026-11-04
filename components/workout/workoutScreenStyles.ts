import { StyleSheet } from 'react-native';
import { layout, palettes, spacing } from '@/theme';

export const workoutScreenStyles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: palettes.dark.background,
  },
  safe: {
    flex: 1,
    paddingHorizontal: layout.screenPadding,
  },
  scroll: {
    flex: 1,
    minHeight: 0,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xl,
  },
  controls: {
    flexShrink: 0,
    marginBottom: spacing.huge,
  },
});
