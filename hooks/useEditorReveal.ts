import { useCallback, useRef, type RefObject } from 'react';
import { useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { measureWindow, revealScrollDelta, type ScrollInstance, type ViewInstance } from '@/lib/keyboardReveal';
import { spacing } from '@/theme';

const revealMargins = { top: spacing.xl, bottom: spacing.lg };

export interface EditorReveal {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  revealEditor: (field: ViewInstance | null, actions: ViewInstance | null, keyboardHeight: number) => void;
}

export function useEditorReveal(scrollRef: RefObject<ScrollInstance | null>): EditorReveal {
  const { height: windowHeight } = useWindowDimensions();
  const scrollOffset = useRef<number>(0);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>): void => {
    scrollOffset.current = event.nativeEvent.contentOffset.y;
  }, []);

  const revealEditor = useCallback(
    (field: ViewInstance | null, actions: ViewInstance | null, keyboardHeight: number): void => {
      const scroll = scrollRef.current;
      if (!scroll || !field || !actions) return;
      void Promise.all([measureWindow(scroll), measureWindow(field), measureWindow(actions)]).then(
        ([viewport, fieldRect, actionsRect]) => {
          const delta = revealScrollDelta(
            { viewport, field: fieldRect, actions: actionsRect, keyboardTop: windowHeight - keyboardHeight },
            revealMargins,
          );
          if (delta === 0) return;
          scroll.scrollTo({ y: Math.max(0, scrollOffset.current + delta), animated: true });
        },
      );
    },
    [scrollRef, windowHeight],
  );

  return { onScroll, revealEditor };
}
