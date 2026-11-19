import { useCallback, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MIN_TOUCH_TARGET } from '@/components/touch';
import { MapPin, Plane, Trash2 } from 'lucide-react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button, Card, EmptyState, IconBadge, InlineError, Input, ListRow, Screen, ScreenHeader, Text } from '@/components';
import { TripResults } from '@/components/corra/TripResults';
import { cityLabel } from '@/lib/corraCity';
import { peekPickedCity } from '@/lib/corraCityPick';
import { isoDate } from '@/lib/corraFormat';
import { maskDate } from '@/lib/corraEventDraft';
import { isoFromMasked, tripProblem } from '@/lib/corraTripDraft';
import { useCorraTrip } from '@/hooks/useCorraTrip';
import { usePremium } from '@/hooks/usePremium';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { City } from '@/types/corra';

export default function TravelScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { isPremium } = usePremium();
  const trips = useCorraTrip(isPremium);
  const [city, setCity] = useState<City | null>(null);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  useFocusEffect(
    useCallback((): void => {
      setCity(peekPickedCity('travel'));
    }, []),
  );

  const save = async (): Promise<void> => {
    if (!city) {
      setError('Escolha a cidade de destino.');
      return;
    }
    const startsOn = isoFromMasked(start);
    const endsOn = isoFromMasked(end);
    const problem = tripProblem(startsOn, endsOn, isoDate(new Date()));
    if (problem || !startsOn || !endsOn) {
      setError(problem);
      return;
    }
    const failure = await trips.add(city.id, startsOn, endsOn);
    setError(failure);
    if (!failure) {
      setStart('');
      setEnd('');
    }
  };

  if (!isPremium) {
    return (
      <Screen scroll flush>
        <ScreenHeader showBack title="Modo viagem" fallbackHref="/corra" />
        <View style={styles.body}>
          <EmptyState
            icon={<IconBadge><Plane size={sizes.iconLg} color={colors.primaryDeep} strokeWidth={sizes.iconStroke} /></IconBadge>}
            title="Corra junto em viagem"
            description="Veja eventos e pessoas da cidade de destino nas datas da viagem. Recurso Premium."
            action={<Button label="Conhecer o Premium" onPress={() => { router.push('/plan-paywall'); }} />}
          />
        </View>
      </Screen>
    );
  }

  const active = trips.data.find((trip) => trip.id === selected) ?? null;
  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Modo viagem" fallbackHref="/corra" />
      <View style={styles.body}>
        <Card flush>
          <ListRow
            title="Destino"
            value={city ? cityLabel(city) : 'Escolher'}
            leading={<MapPin size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
            showChevron
            onPress={() => { router.push({ pathname: '/corra/city', params: { purpose: 'travel' } }); }}
          />
        </Card>
        <View style={styles.row}>
          <Input style={styles.half} label="Ida" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={start} onChangeText={(value) => { setStart(maskDate(value)); }} />
          <Input style={styles.half} label="Volta" placeholder="DD/MM/AAAA" keyboardType="number-pad" value={end} onChangeText={(value) => { setEnd(maskDate(value)); }} />
        </View>
        <InlineError message={error ?? trips.error} />
        <Button label="Salvar viagem" disabled={trips.busy} onPress={() => void save()} />
        <Text variant="caption" color={colors.textSecondary}>
          Os dados da viagem são apagados no dia seguinte à volta.
        </Text>
        {trips.data.length > 0 ? (
          <Card flush>
            {trips.data.map((trip, index) => (
              <ListRow
                key={trip.id}
                title={trip.cityName || 'Viagem'}
                subtitle={`${trip.startsOn.split('-').reverse().join('/')} a ${trip.endsOn.split('-').reverse().join('/')}`}
                accessibilityState={{ selected: trip.id === selected }}
                divider={index < trips.data.length - 1}
                onPress={() => { setSelected(trip.id); }}
                trailing={
                  <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="Apagar viagem" onPress={() => void trips.remove(trip.id)}>
                    <Trash2 size={sizes.iconMd} color={colors.danger} strokeWidth={sizes.iconStroke} />
                  </Pressable>
                }
              />
            ))}
          </Card>
        ) : null}
        {active ? <TripResults trip={active} /> : null}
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
  icon: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
