import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect, useIsFocused } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { checkedInToday, markCheckedIn } from '../lib/dailyCheckIn';

/**
 * Opens the live location sheet the first time Home is shown each day, including
 * when the app was left open overnight. Not while frozen: the profile is hidden then.
 */
export function useDailyCheckIn() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const focused = useRef(false);
  const isFocused = useIsFocused();
  const id = user?.id;
  const updatedAt = user?.driverLocation?.updatedAt;
  const skip = !id || Boolean(user?.commissionFrozenAt);

  const check = useCallback(async () => {
    if (skip || !id || !focused.current) return;
    if (!(await checkedInToday(id, updatedAt)) && focused.current) setOpen(true);
  }, [id, skip, updatedAt]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      check();
      return () => {
        focused.current = false;
      };
    }, [check])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  const close = useCallback(() => {
    setOpen(false);
    if (id) markCheckedIn(id);
  }, [id]);

  // Never over another screen, such as a review opened from a notification.
  return { open: open && isFocused, close };
}
