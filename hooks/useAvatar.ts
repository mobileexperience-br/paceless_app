import { useCallback, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useSession } from '@/hooks/useSession';
import {
  AvatarError,
  pickAvatar,
  removeAvatarFile,
  saveAvatarPath,
  uploadAvatar,
  type AvatarSource,
} from '@/lib/avatar';
import { currentProfileRevision } from '@/lib/profileGuard';
import { fetchProfile } from '@/lib/profileFetch';

interface UseAvatar {
  avatarUrl: string | null;
  uploading: boolean;
  error: string | null;
  pickAndUpload: (source: AvatarSource) => Promise<void>;
  remove: () => Promise<void>;
}

function messageFrom(error: unknown): string {
  return error instanceof AvatarError
    ? error.message
    : 'Não foi possível atualizar a foto. Tente novamente.';
}

async function avatarPathStored(userId: string, path: string): Promise<boolean> {
  const fresh = await fetchProfile(userId, currentProfileRevision());
  return fresh.row !== null && !fresh.fromCache && fresh.row.avatar_path === path;
}

async function saveOrReconcile(userId: string, path: string): Promise<void> {
  try {
    await saveAvatarPath(userId, path);
  } catch (saveError) {
    const stored =
      !(saveError instanceof AvatarError) && (await avatarPathStored(userId, path).catch((): boolean => false));
    if (stored) return;
    await removeAvatarFile(path).catch((): undefined => undefined);
    throw saveError;
  }
}

export function useAvatar(): UseAvatar {
  const { user } = useSession();
  const { profile, avatarUrl, applyLocal, refresh } = useProfile();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = user?.id ?? null;
  const currentPath = profile?.avatar_path ?? null;

  const pickAndUpload = useCallback(
    async (source: AvatarSource): Promise<void> => {
      if (!userId) return;
      setError(null);
      try {
        const uri = await pickAvatar(source);
        if (!uri) return;
        setUploading(true);
        const path = await uploadAvatar(userId, uri);
        await saveOrReconcile(userId, path);
        applyLocal({ avatar_path: path });
        if (currentPath) await removeAvatarFile(currentPath).catch((): undefined => undefined);
        await refresh();
      } catch (caught) {
        setError(messageFrom(caught));
      } finally {
        setUploading(false);
      }
    },
    [userId, currentPath, applyLocal, refresh],
  );

  const remove = useCallback(async (): Promise<void> => {
    if (!userId || !currentPath) return;
    setError(null);
    setUploading(true);
    try {
      await saveAvatarPath(userId, null);
      applyLocal({ avatar_path: null });
      await removeAvatarFile(currentPath).catch((): undefined => undefined);
      await refresh();
    } catch (caught) {
      setError(messageFrom(caught));
    } finally {
      setUploading(false);
    }
  }, [userId, currentPath, applyLocal, refresh]);

  return { avatarUrl, uploading, error, pickAndUpload, remove };
}
