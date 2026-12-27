import * as SecureStore from 'expo-secure-store';

// Small device preferences (alert toggles, last-used country).
const PREFIX = 'cwd_traveller_pref_';

export const getPref = async (key: string): Promise<string | null> =>
  SecureStore.getItemAsync(PREFIX + key).catch(() => null);

export const setPref = (key: string, value: string) =>
  SecureStore.setItemAsync(PREFIX + key, value).catch(() => {});
