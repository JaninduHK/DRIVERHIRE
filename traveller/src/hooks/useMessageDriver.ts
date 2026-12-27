import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { startConversation } from '../api/trips';
import { useRequireAuth } from './useRequireAuth';
import { qk } from './queries';

/** Opens (or reuses) the chat with a driver, signing in first if needed. */
export function useMessageDriver() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const requireAuth = useRequireAuth();
  const [busy, setBusy] = useState(false);

  const open = useCallback(
    (driverId: string, driverName: string, vehicleId?: string) =>
      requireAuth(async () => {
        setBusy(true);
        try {
          const res = await startConversation(driverId, '', vehicleId);
          queryClient.invalidateQueries({ queryKey: qk.conversations });
          router.push(`/chat/${res.conversation.id}`);
        } catch (e) {
          Alert.alert('Chat not opened', e instanceof Error ? e.message : 'Please try again.');
        } finally {
          setBusy(false);
        }
      }, `Sign in to message ${driverName.split(' ')[0]}`),
    [requireAuth, queryClient, router]
  );

  return { open, busy };
}
