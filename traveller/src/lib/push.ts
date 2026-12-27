import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { registerPushToken, unregisterPushToken } from '../api/account';

// expo-notifications throws at import time inside Expo Go (SDK 53+ removed remote
// push from Expo Go). So we never statically import it — we lazy-require it only
// in a real dev/standalone build on a physical-capable runtime.
const isExpoGo =
  Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient';
export const isPushSupported = !isExpoGo;

// The most recently registered token, so logout can unregister it.
let currentPushToken: string | null = null;
export const getCurrentPushToken = () => currentPushToken;

const getProjectId = (): string | undefined =>
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

let handlerConfigured = false;
const loadNotifications = () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Notifications = require('expo-notifications');
  if (!handlerConfigured) {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  }
  return Notifications;
};

/**
 * Ask for permission, obtain the Expo push token, and register it with the backend.
 * No-op in Expo Go or on simulators. Safe to call on every login.
 */
export const registerForPushNotifications = async (): Promise<string | null> => {
  // Emulators are skipped, except an Android emulator in a development build:
  // with Google Play services it receives pushes, which makes testing easy.
  const emulatorOk = __DEV__ && Platform.OS === 'android';
  if (isExpoGo || (!Device.isDevice && !emulatorOk)) {
    return null;
  }

  try {
    const Notifications = loadNotifications();

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') {
      if (__DEV__) console.log('[push] permission not granted:', status);
      return null;
    }

    const projectId = getProjectId();
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    const token = tokenResponse.data;
    if (token) {
      currentPushToken = token;
      const saved = await registerPushToken(token).then(
        () => true,
        (e) => {
          console.warn('Push token not saved on the server:', e?.message);
          return false;
        }
      );
      if (__DEV__) console.log('[push] token', token, saved ? '(saved on server)' : '(not saved)');
    }
    return token ?? null;
  } catch (error) {
    console.warn('Push registration failed:', error);
    return null;
  }
};

export const removePushRegistration = async (token: string | null) => {
  if (!token) return;
  await unregisterPushToken(token).catch(() => undefined);
  if (token === currentPushToken) currentPushToken = null;
};

/**
 * Subscribe to notification taps and deep-link via `onData`, including the tap that
 * launched the app from closed. No-op in Expo Go. Returns an unsubscribe function.
 */
type TapResponse = {
  notification: { request: { identifier?: string; content: { data: Record<string, unknown> } } };
};
let lastHandledTap: string | null = null;

export const addNotificationTapListener = (
  onData: (data: Record<string, unknown> | undefined) => void
): (() => void) => {
  if (isExpoGo) {
    return () => {};
  }
  try {
    const Notifications = loadNotifications();
    const handle = (response: TapResponse | null) => {
      if (!response) return;
      const id = response.notification?.request?.identifier ?? null;
      if (id && id === lastHandledTap) return; // same tap seen twice (listener + launch check)
      lastHandledTap = id;
      onData(response.notification?.request?.content?.data);
    };
    const sub = Notifications.addNotificationResponseReceivedListener(handle);

    // A tap that opened the app from closed. Clear it so a reload doesn't reopen it.
    const launch: TapResponse | null = Notifications.getLastNotificationResponse?.() ?? null;
    if (launch) {
      Notifications.clearLastNotificationResponse?.();
      handle(launch);
    }
    return () => sub.remove();
  } catch {
    return () => {};
  }
};
