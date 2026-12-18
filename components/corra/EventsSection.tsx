import { useState, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, InlineError, SegmentedTabs } from '@/components';
import { CorraEmptyState } from '@/components/corra/CorraEmptyState';
import { EventCard } from '@/components/corra/EventCard';
import { EventFiltersBar } from '@/components/corra/EventFiltersBar';
import { useCorraEvents } from '@/hooks/useCorraEvents';
import { spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { CorraPhase, DayPeriod } from '@/types/corra';

interface EventsSectionProps {
  cityId: number;
  premium: boolean;
}

const scopes = ['Próximos', 'Oficiais'] as const;

export function EventsSection({ cityId, premium }: EventsSectionProps): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const [phase, setPhase] = useState<CorraPhase | null>(null);
  const [period, setPeriod] = useState<DayPeriod | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [accessibleOnly, setAccessibleOnly] = useState(false);
  const [scope, setScope] = useState<string>(scopes[0]);
  const { data, loading, error, reload, watch } = useCorraEvents(cityId, { phase, date, accessibleOnly }, period);
  const all = data.events;
  const official = all.filter((event) => event.isOfficial);
  const shown = scope === 'Oficiais' ? official : all;
  const create = (): void => { router.push('/corra/events/new'); };

  const renderList = (): ReactElement => {
    if (loading && all.length === 0) {
      return <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando eventos" style={styles.loader} />;
    }
    if (shown.length === 0) {
      return <CorraEmptyState watching={data.watching} onCreate={create} onWatch={() => void watch()} />;
    }
    return (
      <View style={styles.list}>
        {shown.map((event) => (
          <EventCard key={event.id} event={event} onPress={() => { router.push(`/corra/events/${event.id}`); }} />
        ))}
        <Button label="Criar evento" variant="secondary" onPress={create} />
      </View>
    );
  };

  return (
    <View style={styles.section}>
      <EventFiltersBar
        phase={phase}
        period={period}
        date={date}
        accessibleOnly={accessibleOnly}
        premium={premium}
        onPhase={setPhase}
        onPeriod={setPeriod}
        onDate={setDate}
        onAccessible={setAccessibleOnly}
      />
      {official.length > 0 ? <SegmentedTabs items={scopes} value={scope} onChange={setScope} /> : null}
      <InlineError message={error} />
      {error && all.length === 0 ? <Button label="Tentar novamente" variant="secondary" onPress={() => void reload()} /> : renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.md,
  },
  list: {
    gap: spacing.md,
  },
  loader: {
    paddingVertical: spacing.huge,
  },
});
