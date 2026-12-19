import * as SecureStore from 'expo-secure-store';

const SRI_LANKA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const keyFor = (userId: string) => `carwithdriver_checkin_${userId.replace(/[^\w.-]/g, '')}`;

/** Calendar day in Sri Lanka (YYYY-MM-DD), whatever the phone's time zone is. */
const dayOf = (time: number) => new Date(time + SRI_LANKA_OFFSET_MS).toISOString().slice(0, 10);

/** Has this driver already been asked, or updated their location, today? */
export const checkedInToday = async (userId: string, locationUpdatedAt?: string): Promise<boolean> => {
  const today = dayOf(Date.now());
  if (locationUpdatedAt && dayOf(new Date(locationUpdatedAt).getTime()) === today) return true;
  return (await SecureStore.getItemAsync(keyFor(userId)).catch(() => null)) === today;
};

export const markCheckedIn = (userId: string) =>
  SecureStore.setItemAsync(keyFor(userId), dayOf(Date.now())).catch(() => {});
