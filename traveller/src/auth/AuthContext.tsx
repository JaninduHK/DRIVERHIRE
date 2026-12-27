import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMe, logoutSession, passwordSignIn } from '../api/account';
import { ApiError } from '../api/client';
import { getCurrentPushToken, removePushRegistration } from '../lib/push';
import { getRefreshToken, setAuthToken, setRefreshToken, setUnauthorizedHandler } from '../lib/session';
import { signInWithBrowser } from '../lib/sso';
import { queryClient } from '../lib/queryClient';
import {
  saveToken,
  loadToken,
  deleteToken,
  saveRefreshToken,
  loadRefreshToken,
  deleteRefreshToken,
} from '../lib/tokenStore';
import type { AuthResponse, User } from '../types';

// 'guest' = browsing without an account. Drivers and vehicles are public;
// sign-in is asked for only when the traveller requests quotes, chats or books.
type AuthStatus = 'loading' | 'authenticated' | 'guest' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  isSignedIn: boolean;
  signIn: () => Promise<User>;
  signInWithPassword: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TRAVELLER_ONLY_MESSAGE =
  'This app is for travellers. Drivers, please use the Car With Driver driver app.';

const BOOTSTRAP_RETRY_DELAYS_MS = [1000, 2000];
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const normalizeUser = (payload: { user: User } | User): User =>
  payload && typeof payload === 'object' && 'user' in payload ? (payload as { user: User }).user : (payload as User);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUserState] = useState<User | null>(null);

  const clearSession = useCallback(async () => {
    setAuthToken(null);
    setRefreshToken(null);
    await Promise.all([deleteToken(), deleteRefreshToken()]);
    setUserState(null);
    setStatus('guest');
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] === 'me' });
  }, []);

  const bootstrap = useCallback(async () => {
    setStatus('loading');
    const stored = await loadToken();
    if (!stored) {
      setStatus('guest');
      return;
    }
    setAuthToken(stored);
    setRefreshToken(await loadRefreshToken());

    for (let attempt = 0; attempt <= BOOTSTRAP_RETRY_DELAYS_MS.length; attempt += 1) {
      try {
        const me = normalizeUser(await getMe());
        if (me.role !== 'guest') {
          await clearSession();
          return;
        }
        setUserState(me);
        setStatus('authenticated');
        return;
      } catch (error) {
        // A 401 here means the silent refresh also failed: the session is over.
        if (error instanceof ApiError && error.status === 401) {
          await clearSession();
          return;
        }
        if (attempt < BOOTSTRAP_RETRY_DELAYS_MS.length) await wait(BOOTSTRAP_RETRY_DELAYS_MS[attempt]);
      }
    }
    setStatus('error');
  }, [clearSession]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  const acceptSession = useCallback(async (res: AuthResponse): Promise<User> => {
    const authUser = normalizeUser(res as unknown as { user: User });
    if (authUser.role !== 'guest') {
      // Revoke the session we were just given; this app cannot use it.
      await logoutSession(res.refreshToken).catch(() => {});
      throw new Error(TRAVELLER_ONLY_MESSAGE);
    }
    setAuthToken(res.token);
    setRefreshToken(res.refreshToken);
    await Promise.all([saveToken(res.token), saveRefreshToken(res.refreshToken)]);
    setUserState(authUser);
    setStatus('authenticated');
    return authUser;
  }, []);

  const signIn = useCallback(async () => acceptSession(await signInWithBrowser()), [acceptSession]);
  const signInWithPassword = useCallback(
    async (email: string, password: string) => acceptSession(await passwordSignIn(email, password)),
    [acceptSession]
  );

  const logout = useCallback(async () => {
    await removePushRegistration(getCurrentPushToken());
    await logoutSession(getRefreshToken()).catch(() => {});
    await clearSession();
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    try {
      const me = normalizeUser(await getMe());
      if (me.role === 'guest') setUserState(me);
    } catch {
      // transient: keep the current user
    }
  }, []);

  const setUser = useCallback((next: User) => setUserState(next), []);
  const retry = useCallback(() => {
    bootstrap();
  }, [bootstrap]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      isSignedIn: status === 'authenticated' && Boolean(user),
      signIn,
      signInWithPassword,
      logout,
      refreshUser,
      setUser,
      retry,
    }),
    [status, user, signIn, signInWithPassword, logout, refreshUser, setUser, retry]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
