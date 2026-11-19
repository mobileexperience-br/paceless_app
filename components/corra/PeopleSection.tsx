import { useState, type ReactElement } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Users } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Card, EmptyState, IconBadge, InlineError } from '@/components';
import { FilterChip } from '@/components/corra/FilterChip';
import { PersonCard } from '@/components/corra/PersonCard';
import { corraPhases, phaseLabels } from '@/lib/corraPhase';
import { useCorraPeople } from '@/hooks/useCorraPeople';
import { sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { CorraPhase } from '@/types/corra';

export function PeopleSection({ cityId }: { cityId: number }): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const [phase, setPhase] = useState<CorraPhase | null>(null);
  const { data, loading, error } = useCorraPeople(cityId, phase);

  const renderList = (): ReactElement => {
    if (loading && data.length === 0) {
      return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando pessoas" style={styles.loader} />;
    }
    if (data.length === 0) {
      return (
        <EmptyState
          icon={
            <IconBadge>
              <Users size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} />
            </IconBadge>
          }
          title="Ninguém nessa fase por aqui ainda"
          description="Crie um evento: ele aparece para todo mundo da cidade."
        />
      );
    }
    return (
      <Card flush>
        {data.map((person, index) => (
          <PersonCard
            key={person.userId}
            person={person}
            divider={index < data.length - 1}
            onPress={() => { router.push(`/corra/people/${person.userId}`); }}
          />
        ))}
      </Card>
    );
  };

  return (
    <View style={styles.section}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {corraPhases.map((item) => (
          <FilterChip
            key={item}
            label={phaseLabels[item]}
            selected={phase === item}
            onPress={() => { setPhase(phase === item ? null : item); }}
          />
        ))}
      </ScrollView>
      <InlineError message={error} />
      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  row: {
    gap: spacing.sm,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
