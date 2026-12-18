import { useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, RefreshControl, StyleSheet, View } from 'react-native';
import { Button, EmptyState, InlineError, Input } from '@/components';
import { MessageBubble } from '@/components/corra/MessageBubble';
import { ReportSheet } from '@/components/corra/ReportSheet';
import type { Thread } from '@/lib/corraSocialQueries';
import { useCorraBlocks } from '@/hooks/useCorraBlocks';
import { useCorraBoard } from '@/hooks/useCorraBoard';
import { useDialog } from '@/hooks/useDialog';
import { layout, spacing } from '@/theme';
import { useTheme } from '@/hooks/useTheme';
import type { CorraMessage } from '@/types/corra';

interface ChatThreadProps {
  thread: Thread;
  userId: string;
  names: ReadonlyMap<string, string>;
  emptyText: string;
}

export function ChatThread({ thread, userId, names, emptyText }: ChatThreadProps): ReactElement {
  const { colors } = useTheme();
  const dialog = useDialog();
  const board = useCorraBoard(thread);
  const blocks = useCorraBlocks(false);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [reported, setReported] = useState<string | null>(null);

  const send = async (): Promise<void> => {
    const body = draft.trim();
    if (!body) return;
    const failure = await board.send(body);
    setSendError(failure);
    if (!failure) setDraft('');
  };

  const openActions = async (message: CorraMessage): Promise<void> => {
    const name = names.get(message.authorId) ?? 'esta pessoa';
    const report = await dialog.confirm({ title: 'Mensagem', message: `O que deseja fazer com a mensagem de ${name}?`, confirmLabel: 'Denunciar', cancelLabel: 'Bloquear autor' , dismissable: true });
    if (report) {
      setReported(message.id);
      return;
    }
    const sure = await dialog.confirm({ title: `Bloquear ${name}?`, message: 'Vocês deixam de ver um ao outro.', confirmLabel: 'Bloquear', destructive: true });
    if (!sure) return;
    const failure = await blocks.block(message.authorId);
    if (failure) await dialog.alert({ title: 'Não foi possível bloquear', message: failure });
    await board.reload();
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <FlatList
        style={styles.fill}
        contentContainerStyle={styles.list}
        data={board.data}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={board.refreshing} onRefresh={() => void board.refresh()} tintColor={colors.primaryDeep} />}
        ListEmptyComponent={
          board.loading ? <ActivityIndicator color={colors.primaryDeep} accessibilityLabel="Carregando mensagens" /> : <EmptyState title="Sem mensagens ainda" description={emptyText} />
        }
        ListHeaderComponent={<InlineError message={board.error} />}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            mine={item.authorId === userId}
            authorName={names.get(item.authorId) ?? 'Participante'}
            onLongPress={() => void openActions(item)}
          />
        )}
      />
      <View style={styles.composer}>
        <InlineError message={sendError} />
        <Input placeholder="Escreva uma mensagem" value={draft} onChangeText={setDraft} maxLength={500} multiline accessibilityLabel="Mensagem" />
        <Button label={board.sending ? 'Enviando...' : 'Enviar'} disabled={board.sending || draft.trim() === ''} onPress={() => void send()} />
      </View>
      <ReportSheet target={reported ? { messageId: reported } : null} onClose={() => { setReported(null); }} />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  list: {
    padding: layout.screenPadding,
    gap: spacing.sm,
  },
  composer: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
});
