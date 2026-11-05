import { type ComponentRef, type ReactNode, type ReactElement, type Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { layout, palettes } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  flush?: boolean;
  dark?: boolean;
  edges?: Edge[];
  style?: ViewStyle;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  keyboardOffset?: number;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
}

const defaultEdges: Edge[] = ['top', 'bottom', 'left', 'right'];

export function Screen({
  children,
  scroll = false,
  flush = false,
  dark = false,
  edges = defaultEdges,
  style,
  scrollRef,
  keyboardOffset = 0,
  onScroll,
}: ScreenProps): ReactElement {
  const { colors } = useTheme();
  const background = dark ? palettes.dark.background : colors.background;
  const padding = flush ? undefined : layout.screenPadding;

  return (
    <SafeAreaView edges={edges} style={[styles.safe, { backgroundColor: background }]}>
      {scroll ? (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'android' ? 'height' : undefined}
          keyboardVerticalOffset={keyboardOffset}
          style={styles.content}
        >
          <ScrollView
            ref={scrollRef}
            automaticallyAdjustKeyboardInsets
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            onScroll={onScroll}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.scrollContent,
              { paddingHorizontal: padding },
              style,
            ]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </KeyboardAvoidingView>
      ) : (
        <View style={[styles.content, { paddingHorizontal: padding }, style]}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: layout.screenBottom,
  },
});
