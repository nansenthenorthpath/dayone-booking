import { useQueryClient } from '@tanstack/react-query';
import type { AuthResponse, User } from '@task-manager/api-types';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../../shared/api/auth.api';
import { onAuthFailure, refreshSession } from '../../shared/api/session';
import { tokenStore } from '../../shared/api/token-store';

type AuthState = { status: 'loading' } | { status: 'anonymous' } | { status: 'authenticated'; user: User };

interface AuthContextValue {
  state: AuthState;
  signIn: (session: AuthResponse) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  const markAnonymous = useCallback(() => {
    tokenStore.set(null);
    queryClient.clear();
    setState({ status: 'anonymous' });
  }, [queryClient]);

  useEffect(() => {
    let active = true;
    refreshSession()
      .then((session) => active && setState({ status: 'authenticated', user: session.user }))
      .catch(() => active && setState({ status: 'anonymous' }));
    const unsubscribe = onAuthFailure(markAnonymous);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [markAnonymous]);

  const signIn = useCallback((session: AuthResponse) => {
    tokenStore.set(session.accessToken);
    setState({ status: 'authenticated', user: session.user });
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      markAnonymous();
    }
  }, [markAnonymous]);

  const value = useMemo(() => ({ state, signIn, signOut }), [state, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

export function useCurrentUser(): User {
  const { state } = useAuth();
  if (state.status !== 'authenticated') throw new Error('useCurrentUser requires an authenticated session');
  return state.user;
}
