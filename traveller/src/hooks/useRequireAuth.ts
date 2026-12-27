import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../auth/AuthContext';

/**
 * Wraps an action that needs an account. Signed in: runs it. Browsing as a
 * guest: opens the sign-in screen, which comes back here when done.
 */
export function useRequireAuth() {
  const { isSignedIn } = useAuth();
  const router = useRouter();
  return useCallback(
    (action: () => void, reason?: string) => {
      if (isSignedIn) {
        action();
        return;
      }
      router.push({ pathname: '/sign-in', params: reason ? { reason } : {} });
    },
    [isSignedIn, router]
  );
}
