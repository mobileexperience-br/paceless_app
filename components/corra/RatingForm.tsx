import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Star } from 'lucide-react-native';
import { Button, Card, InlineError, Text } from '@/components';
import { SwitchRow } from '@/components/corra/SwitchRow';
import { MIN_TOUCH_TARGET } from '@/components/touch';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';

interface RatingFormProps {
  busy: boolean;
  error: string | null;
  onSubmit: (score: number, feltSafe: boolean) => void;
}

const scores = [1, 2, 3, 4, 5] as const;

export function RatingForm({ busy, error, onSubmit }: RatingFormProps): ReactElement {
  const { colors } = useTheme();
  const [score, setScore] = useState(0);
  const [feltSafe, setFeltSafe] = useState(true);
  return (
    <Card style={styles.card}>
      <Text variant="bodyStrong">Como foi?</Text>
      <View style={styles.stars} accessibilityRole="radiogroup">
        {scores.map((value) => (
          <Pressable
            key={value}
            style={styles.star}
            accessibilityRole="radio"
            accessibilityState={{ selected: score === value }}
            accessibilityLabel={value === 1 ? '1 estrela' : `${value} estrelas`}
            onPress={() => { setScore(value); }}
          >
            <Star
              size={sizes.iconXl}
              color={value <= score ? colors.primaryDeep : colors.borderStrong}
              fill={value <= score ? colors.primary : 'transparent'}
              strokeWidth={sizes.iconStroke}
            />
          </Pressable>
        ))}
      </View>
      <SwitchRow title="Me senti segura(o)" value={feltSafe} onChange={setFeltSafe} />
      <InlineError message={error} />
      <Button label="Enviar avaliação" variant="secondary" disabled={score === 0 || busy} onPress={() => { onSubmit(score, feltSafe); }} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  stars: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  star: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
