import { useState, type ReactElement } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, InlineError, Input, Screen, ScreenHeader, Text } from '@/components';
import { FilterChip } from '@/components/corra/FilterChip';
import { PhoneVerifyCard } from '@/components/corra/PhoneVerifyCard';
import { SwitchRow } from '@/components/corra/SwitchRow';
import { createEvent } from '@/lib/corraApi';
import { draftProblem, maskDate, maskTime, referenceWorkoutFor, startsAtFrom, type EventDraft } from '@/lib/corraEventDraft';
import { isoDate } from '@/lib/corraFormat';
import { corraPhases, phaseLabels } from '@/lib/corraPhase';
import { messageOf } from '@/hooks/useCorraLoad';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useCorraProfile } from '@/hooks/useCorraProfile';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { CorraPhase } from '@/types/corra';

const durations = [30, 45, 60, 90] as const;
const capacities = [4, 6, 8, 12, 20] as const;

export default function NewEventScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { profile, reload } = useCorraProfile();
  const { plan } = useActivePlan({ live: false });
  const [draft, setDraft] = useState<EventDraft>({ title: '', date: '', time: '', neighborhood: '', meetingPoint: '', durationMin: 45, capacity: 8 });
  const [phase, setPhase] = useState<CorraPhase | null>(null);
  const [accessible, setAccessible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const chosenPhase = phase ?? profile?.phase ?? 'run_5k';
  const set = (changes: Partial<EventDraft>): void => { setDraft((current) => ({ ...current, ...changes })); };

  const submit = async (): Promise<void> => {
    const problem = draftProblem(draft, new Date());
    const startsAt = startsAtFrom(draft.date, draft.time);
    if (problem || !startsAt) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      const eventId = await createEvent({
        title: draft.title.trim(),
        neighborhood: draft.neighborhood.trim(),
        meetingPoint: draft.meetingPoint.trim(),
        startsAt: startsAt.toISOString(),
        durationMin: draft.durationMin,
        phase: chosenPhase,
        capacity: draft.capacity,
        accessibleRoute: accessible,
        referenceWorkout: referenceWorkoutFor(plan, isoDate(startsAt)),
      });
      router.replace(`/corra/events/${eventId}`);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Criar evento" fallbackHref="/corra" />
      <View style={styles.body}>
        {profile && !profile.verifiedPhone ? <PhoneVerifyCard onVerified={() => void reload()} /> : null}
        <Input label="Título" placeholder="Ex.: Rodagem leve no parque" value={draft.title} maxLength={60} onChangeText={(title) => { set({ title }); }} />
        <View style={styles.row}>
          <Input style={styles.half} label="Data" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={draft.date} onChangeText={(value) => { set({ date: maskDate(value) }); }} />
          <Input style={styles.half} label="Horário" placeholder="HH:MM" keyboardType="number-pad" value={draft.time} onChangeText={(value) => { set({ time: maskTime(value) }); }} />
        </View>
        <Input label="Bairro" value={draft.neighborhood} maxLength={60} onChangeText={(neighborhood) => { set({ neighborhood }); }} />
        <Input
          label="Ponto de encontro público"
          helper="Só quem confirmar presença vê o local exato."
          value={draft.meetingPoint}
          maxLength={140}
          onChangeText={(meetingPoint) => { set({ meetingPoint }); }}
        />
        <Text variant="captionStrong">Fase alvo</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {corraPhases.map((item) => (
            <FilterChip key={item} label={phaseLabels[item]} selected={chosenPhase === item} onPress={() => { setPhase(item); }} />
          ))}
        </ScrollView>
        <Text variant="captionStrong">Duração</Text>
        <View style={styles.chips}>
          {durations.map((minutes) => (
            <FilterChip key={minutes} label={`${minutes} min`} selected={draft.durationMin === minutes} onPress={() => { set({ durationMin: minutes }); }} />
          ))}
        </View>
        <Text variant="captionStrong">Vagas</Text>
        <View style={styles.chips}>
          {capacities.map((capacity) => (
            <FilterChip key={capacity} label={`${capacity} pessoas`} selected={draft.capacity === capacity} onPress={() => { set({ capacity }); }} />
          ))}
        </View>
        <Card flush>
          <SwitchRow title="Percurso plano/acessível" value={accessible} onChange={setAccessible} />
        </Card>
        <Text variant="caption" color={colors.textSecondary}>
          O treino de referência é o do seu plano no dia do evento. Cada pessoa registra a própria corrida, que conta no plano dela.
        </Text>
        <InlineError message={error} />
        <Button label={busy ? 'Criando...' : 'Criar evento'} disabled={busy} onPress={() => void submit()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenBottom,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
