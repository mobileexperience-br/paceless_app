import { useEffect, useState, type ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Card, EmptyState, InlineError, Input, ListRow, Screen, ScreenHeader } from '@/components';
import { cityLabel, isSearchable } from '@/lib/corraCity';
import { isCityPickPurpose, setPickedCity } from '@/lib/corraCityPick';
import { searchCities, updateCorraProfile } from '@/lib/corraQueries';
import { messageOf } from '@/hooks/useCorraLoad';
import { useSession } from '@/hooks/useSession';
import { layout, sizes, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { City } from '@/types/corra';

const searchDelayMs = 300;

export default function CityScreen(): ReactElement {
  const { colors } = useTheme();
  const router = useRouter();
  const { user } = useSession();
  const params = useLocalSearchParams<{ purpose?: string }>();
  const purpose = isCityPickPurpose(params.purpose) ? params.purpose : 'activate';
  const [term, setTerm] = useState('');
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSearchable(term)) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      searchCities(term)
        .then((found) => {
          if (!active) return;
          setCities(found);
          setError(null);
        })
        .catch((caught: unknown) => {
          if (active) setError(messageOf(caught));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, searchDelayMs);
    return (): void => {
      active = false;
      clearTimeout(timer);
    };
  }, [term]);

  const choose = async (city: City): Promise<void> => {
    if (purpose === 'profile' && user) {
      try {
        await updateCorraProfile(user.id, { city_id: city.id });
      } catch (caught) {
        setError(messageOf(caught));
        return;
      }
    }
    setPickedCity(purpose, city);
    router.back();
  };

  const searchable = isSearchable(term);
  return (
    <Screen scroll flush>
      <ScreenHeader showBack title="Escolher cidade" fallbackHref="/corra" />
      <View style={styles.body}>
        <Input
          label="Cidade"
          placeholder="Digite o nome da cidade"
          value={term}
          onChangeText={setTerm}
          autoFocus
          autoCorrect={false}
          accessibilityHint="Digite ao menos duas letras para buscar"
        />
        <InlineError message={error} />
        {loading ? <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Buscando cidades" /> : null}
        {searchable && !loading && cities.length === 0 && !error ? (
          <EmptyState title="Nenhuma cidade encontrada" description="Confira a grafia ou tente só o começo do nome." />
        ) : null}
        {searchable && cities.length > 0 ? (
          <Card flush>
            {cities.map((city, index) => (
              <ListRow
                key={city.id}
                title={cityLabel(city)}
                leading={<MapPin size={sizes.iconMd} color={colors.textSecondary} strokeWidth={sizes.iconStroke} />}
                divider={index < cities.length - 1}
                onPress={() => void choose(city)}
              />
            ))}
          </Card>
        ) : null}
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
});
