import { useEffect, useRef } from 'react';
import { useRouter, type Href } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { registerForPushNotifications, addNotificationTapListener } from '../lib/push';
import { useAuth } from '../auth/AuthContext';
import { getPref } from '../lib/prefs';

const hrefForData = (data: Record<string, unknown> | undefined): Href | null => {
  if (!data) return null;
  switch (data.type) {
    case 'message':
      return data.conversationId ? (`/chat/${data.conversationId}` as Href) : ('/chats' as Href);
    case 'offer':
      if (data.briefId) return `/offers/${data.briefId}` as Href;
      return data.conversationId ? (`/chat/${data.conversationId}` as Href) : ('/quotes' as Href);
    case 'booking':
      return data.bookingId ? (`/bookings/${data.bookingId}` as Href) : ('/bookings' as Href);
    default:
      return null;
  }
};

/** Registers this device for pushes once signed in, and opens the right screen on tap. */
export function usePush() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isSignedIn } = useAuth();
  const registered = useRef(false);

  useEffect(() => {
    if (isSignedIn && !registered.current) {
      registered.current = true;
      // Respect the Alerts switch in Profile.
      getPref('alerts').then((v) => {
        if (v !== 'off') registerForPushNotifications();
      });
    }
    if (!isSignedIn) registered.current = false;
  }, [isSignedIn]);

  useEffect(
    () =>
      addNotificationTapListener((data) => {
        queryClient.invalidateQueries({ queryKey: ['me'] });
        const href = hrefForData(data);
        // Wait a tick so a launch tap doesn't navigate before the navigator mounts.
        if (href) setTimeout(() => router.push(href), 0);
      }),
    [router, queryClient]
  );
}
