import type { ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/Text';
import { createStyles, radius, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import type { CorraMessage } from '@/types/corra';

interface MessageBubbleProps {
  message: CorraMessage;
  mine: boolean;
  authorName: string;
  onLongPress?: () => void;
}

const timeFormat = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

export function MessageBubble({ message, mine, authorName, onLongPress }: MessageBubbleProps): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const time = timeFormat.format(message.createdAt);
  return (
    <View style={[styles.wrap, mine ? styles.mineWrap : null]}>
      <Pressable
        onLongPress={onLongPress}
        disabled={mine || !onLongPress}
        accessibilityLabel={`${mine ? 'Você' : authorName} às ${time}: ${message.body}`}
        accessibilityHint={mine ? undefined : 'Toque longo para denunciar ou bloquear'}
        style={[styles.bubble, mine ? styles.mine : styles.theirs]}
      >
        {mine ? null : (
          <Text variant="captionStrong" color={colors.primaryDeep}>
            {authorName}
          </Text>
        )}
        <Text variant="body" color={mine ? colors.onPrimary : colors.ink}>
          {message.body}
        </Text>
        <Text variant="label" color={mine ? colors.onPrimary : colors.textSecondary}>
          {time}
        </Text>
      </Pressable>
    </View>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    wrap: {
      flexDirection: 'row',
      justifyContent: 'flex-start',
    },
    mineWrap: {
      justifyContent: 'flex-end',
    },
    bubble: {
      maxWidth: '82%',
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.xs,
    },
    mine: {
      backgroundColor: colors.primary,
    },
    theirs: {
      backgroundColor: colors.track,
    },
  }),
);
