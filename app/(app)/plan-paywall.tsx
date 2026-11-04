import { useEffect, useRef, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { X } from 'lucide-react-native';
import { Screen } from '@/components';
import { PaywallContent } from '@/components/paywall/PaywallContent';
import { useActivePlan } from '@/hooks/useActivePlan';
import { useDialog } from '@/hooks/useDialog';
import { useGeneratePlan, type GeneratePlanResult } from '@/hooks/useGeneratePlan';
import { MIN_TOUCH_TARGET } from '@/components/touch';
import { createStyles, layout, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';

const PREMIUM_ATTEMPTS = 4;
const PREMIUM_RETRY_MS = 2500;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export default function PlanPaywallScreen(): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const router = useRouter();
  const { alert, confirm } = useDialog();
  const { generate } = useGeneratePlan();
  const { reload } = useActivePlan();
  const closedRef = useRef<boolean>(false);
  const purchasingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return (): void => {
      mountedRef.current = false;
    };
  }, []);

  const isMounted = (): boolean => mountedRef.current;

  const closeScreen = (): void => {
    if (closedRef.current) return;
    closedRef.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/(app)');
  };

  const close = (): void => {
    if (purchasingRef.current) return;
    closeScreen();
  };

  const completeUpgrade = async (): Promise<void> => {
    let last: GeneratePlanResult | null = null;
    for (let attempt = 0; attempt < PREMIUM_ATTEMPTS; attempt += 1) {
      last = await generate();
      if (!isMounted()) return;
      if (last.code === 'rate_limited' || last.code === 'level_not_supported' || last.code === 'profile_incomplete') break;
      if (last.code === 'ok' && last.summary?.tier === 'full') {
        await reload();
        closeScreen();
        return;
      }
      if (attempt < PREMIUM_ATTEMPTS - 1) {
        await wait(PREMIUM_RETRY_MS);
        if (!isMounted()) return;
      }
    }
    const plan = await reload();
    if (!isMounted()) return;
    if (last?.error) {
      const retry = await confirm({
        title: 'Plano não atualizado',
        message: last.error,
        confirmLabel: 'Tentar novamente',
        cancelLabel: 'Fechar',
      });
      if (!isMounted()) return;
      if (retry) {
        await completeUpgrade();
        return;
      }
    } else if (plan?.tier === 'free') {
      await alert({
        title: 'Assinatura confirmada',
        message: 'Seu plano completo será liberado em instantes.',
      });
      if (!isMounted()) return;
    }
    closeScreen();
  };

  return (
    <Screen flush>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar"
          hitSlop={sizes.hitSlop}
          onPress={close}
          style={styles.close}
        >
          <X size={sizes.iconLg} color={colors.ink} strokeWidth={sizes.iconStroke} />
        </Pressable>
      </View>
      <PaywallContent
        onPurchased={() => {
          if (purchasingRef.current) return;
          purchasingRef.current = true;
          void completeUpgrade().finally(() => {
            purchasingRef.current = false;
          });
        }}
      />
    </Screen>
  );
}

const makeStyles = createStyles(() =>
  StyleSheet.create({
    bar: {
      alignItems: 'flex-end',
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.sm,
    },
    close: {
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: MIN_TOUCH_TARGET,
      minHeight: MIN_TOUCH_TARGET,
    },
  }),
);
