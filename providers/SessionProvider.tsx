import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { authRedirectUrl } from '@/lib/authRedirect';
import { unregisterPushToken } from '@/lib/pushTokens';
import { clearSignedOutData } from '@/lib/signOutCleanup';
import { translateError, type AuthErrorLike } from '@/lib/authErrors';

export interface AuthResult {
  error: string | null;
}

export interface SignUpResult extends AuthResult {
  needsConfirmation: boolean;
}

export interface SessionValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (name: string, email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<AuthResult>;
  resetPassword: (email: string) => Promise<AuthResult>;
  recovering: boolean;
  startRecovery: () => void;
  finishRecovery: () => void;
  updatePassword: (password: string) => Promise<AuthResult>;
}

const notConfigured: AuthResult = {
  error: 'Serviço de autenticação não configurado.',
};

function toResult(error: AuthErrorLike | null): AuthResult {
  return { error: error ? translateError(error.message, error.code) : null };
}

export const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }): ReactElement {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(supabase !== null);
  const [recovering, setRecovering] = useState(false);
  const explicitSignOutRef = useRef(false);

  useEffect(() => {
    if (!supabase) {
      return;
    }
    let active = true;
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) {
          setSession(data.session);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setSession(null);
          setLoading(false);
        }
      });
    const applyAuthState = (event: AuthChangeEvent, next: Session | null): void => {
      setSession(next);
      setLoading(false);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
    };
    let authQueue: Promise<void> = Promise.resolve();
    const enqueueAuthEvent = (job: () => void | Promise<void>): void => {
      authQueue = authQueue.then(job).catch((): void => undefined);
    };
    const { data } = supabase.auth.onAuthStateChange((event, next): void => {
      if (event !== 'SIGNED_OUT') {
        enqueueAuthEvent((): void => {
          applyAuthState(event, next);
        });
        return;
      }
      const explicit = explicitSignOutRef.current;
      explicitSignOutRef.current = false;
      enqueueAuthEvent(async (): Promise<void> => {
        try {
          await clearSignedOutData(explicit);
        } finally {
          applyAuthState(event, next);
        }
      });
    });
    return (): void => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    if (!supabase) {
      return notConfigured;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return toResult(error);
  }, []);

  const signUp = useCallback(
    async (name: string, email: string, password: string): Promise<SignUpResult> => {
      if (!supabase) {
        return { ...notConfigured, needsConfirmation: false };
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name }, emailRedirectTo: authRedirectUrl },
      });
      if (!error && data.user?.identities?.length === 0) {
        return { error: translateError('already registered'), needsConfirmation: false };
      }
      return {
        ...toResult(error),
        needsConfirmation: !error && data.user !== null && data.session === null,
      };
    },
    [],
  );

  const signOut = useCallback(async (): Promise<AuthResult> => {
    if (!supabase) {
      return notConfigured;
    }
    await unregisterPushToken();
    explicitSignOutRef.current = true;
    const { error } = await supabase.auth.signOut();
    if (error) explicitSignOutRef.current = false;
    return toResult(error);
  }, []);

  const resetPassword = useCallback(async (email: string): Promise<AuthResult> => {
    if (!supabase) {
      return notConfigured;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: authRedirectUrl });
    return toResult(error);
  }, []);

  const updatePassword = useCallback(async (password: string): Promise<AuthResult> => {
    if (!supabase) {
      return notConfigured;
    }
    const { error } = await supabase.auth.updateUser({ password });
    return toResult(error);
  }, []);

  const startRecovery = useCallback((): void => {
    setRecovering(true);
  }, []);

  const finishRecovery = useCallback((): void => {
    setRecovering(false);
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signIn,
      signUp,
      signOut,
      resetPassword,
      recovering,
      startRecovery,
      finishRecovery,
      updatePassword,
    }),
    [session, loading, signIn, signUp, signOut, resetPassword, recovering, startRecovery, finishRecovery, updatePassword],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
