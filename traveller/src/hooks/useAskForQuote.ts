import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useQuoteDraft } from '../lib/quoteDraft';
import { useRequireAuth } from './useRequireAuth';

/** "Ask for quote" on a driver or vehicle: start a request aimed at that driver. */
export function useAskForQuote() {
  const router = useRouter();
  const { reset } = useQuoteDraft();
  const requireAuth = useRequireAuth();
  return useCallback(
    (target: { id: string; name: string; vehicleId?: string } | null) =>
      requireAuth(() => {
        reset({ target, alsoOthers: !target });
        router.push('/quote');
      }, target ? `Sign in to ask ${target.name.split(' ')[0]} for a quote` : 'Sign in to get quotes from Sri Lanka drivers'),
    [requireAuth, reset, router]
  );
}
