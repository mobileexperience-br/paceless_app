import { useMemo, useState, type ReactElement } from 'react';
import { Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RefreshCw, Share2, X } from 'lucide-react-native';
import { ModalSafeArea } from '../ModalSafeArea';
import { Button } from '../Button';
import { Text } from '../Text';
import { BuildInfoSection } from './BuildInfoSection';
import { createStyles, layout, sizes, spacing } from '@/theme';
import { useTheme, useThemedStyles } from '@/hooks/useTheme';
import { useSession } from '@/hooks/useSession';
import { useUpdateCheck } from '@/hooks/useUpdateCheck';
import { collectBuildInfo } from '@/lib/buildInfoCollect';
import { buildSections, sectionsToText } from '@/lib/buildInfoSections';

interface BuildInfoModalProps {
  visible: boolean;
  onClose: () => void;
}

function BuildInfoContent({ onClose }: { onClose: () => void }): ReactElement {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { checking, result, check } = useUpdateCheck();
  const [openedAt] = useState(() => new Date());
  const sections = useMemo(
    () =>
      buildSections(
        collectBuildInfo({ userId: user?.id ?? null, email: user?.email ?? null }),
        openedAt,
      ),
    [user, openedAt],
  );

  const share = (): void => {
    const extra = result ? `\n\n== Verificação de atualização ==\n${result}` : '';
    void Share.share({ message: `${sectionsToText(sections)}${extra}` });
  };

  const iconProps = { size: sizes.iconMd, color: colors.ink, strokeWidth: sizes.iconStroke };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <Text variant="title3" header>
          Informações do app
        </Text>
        <Pressable
          onPress={onClose}
          hitSlop={sizes.hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
        >
          <X {...iconProps} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {sections.map((section) => (
          <BuildInfoSection key={section.title} section={section} />
        ))}
        <View style={styles.check}>
          <Text variant="captionStrong" color={colors.primaryDeep}>
            VERIFICAÇÃO DE ATUALIZAÇÃO
          </Text>
          {result ? (
            <Text variant="caption" selectable>
              {result}
            </Text>
          ) : null}
          <Button
            label="Verificar atualização"
            variant="secondary"
            icon={<RefreshCw {...iconProps} />}
            busy={checking}
            onPress={check}
          />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Copiar tudo" icon={<Share2 {...iconProps} color={colors.onPrimary} />} onPress={share} />
      </View>
    </View>
  );
}

export function BuildInfoModal({ visible, onClose }: BuildInfoModalProps): ReactElement {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalSafeArea>{visible ? <BuildInfoContent onClose={onClose} /> : null}</ModalSafeArea>
    </Modal>
  );
}

const makeStyles = createStyles((colors) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.md,
    },
    content: {
      paddingHorizontal: layout.screenPadding,
      paddingBottom: layout.screenBottom,
    },
    check: {
      gap: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: sizes.hairline,
      borderTopColor: colors.border,
    },
    footer: {
      paddingHorizontal: layout.screenPadding,
      paddingVertical: spacing.md,
    },
  }),
);
