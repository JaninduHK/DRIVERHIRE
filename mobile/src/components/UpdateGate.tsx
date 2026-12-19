import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Download } from 'lucide-react-native';
import { getAppVersions } from '../api/driver';
import { isOlder } from '../lib/version';
import { colors } from '../theme/colors';
import { Button } from './Button';

const STORE_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/app/id6808452213'
    : 'https://play.google.com/store/apps/details?id=lk.carwithdriver.driver';

const LATER_KEY = 'carwithdriver_update_later';
const LATER_MS = 24 * 60 * 60 * 1000; // "Later" hides the message for a day
const RECHECK_MS = 10 * 60 * 1000;

const openStore = () => Linking.openURL(STORE_URL).catch(() => {});

/**
 * Asks the server which app versions are allowed, on launch and on return to the
 * app. Below the required version nothing but the update screen is shown; below
 * the latest there is a message that can be closed. If the server can't be
 * reached, the app opens as usual.
 */
export function UpdateGate({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'ok' | 'available' | 'required'>('ok');
  const checkedAt = useRef(0);

  const check = useCallback(async () => {
    const current = Constants.expoConfig?.version;
    if (!current || Date.now() - checkedAt.current < RECHECK_MS) return;
    checkedAt.current = Date.now();
    try {
      const versions = await getAppVersions();
      const rule = Platform.OS === 'ios' ? versions?.ios : versions?.android;
      if (isOlder(current, rule?.min)) {
        setState('required');
      } else if (isOlder(current, rule?.latest)) {
        const later = Number(await SecureStore.getItemAsync(LATER_KEY).catch(() => null)) || 0;
        setState(Date.now() - later < LATER_MS ? 'ok' : 'available');
      } else {
        setState('ok');
      }
    } catch {
      checkedAt.current = 0; // offline: try again next time the app is opened
    }
  }, []);

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  if (state === 'required') {
    return (
      <View className="flex-1 items-center justify-center bg-white px-8">
        <StatusBar style="dark" />
        <View className="h-16 w-16 items-center justify-center rounded-[20px] bg-brand-tint">
          <Download size={28} color={colors.brand} strokeWidth={2} />
        </View>
        <Text className="mt-5 text-center font-xheavy text-[22px] text-ink">Please update the app</Text>
        <Text className="mt-2 text-center font-med text-[14px] leading-[21px] text-muted">
          This version no longer works with Car With Driver. Update now to keep getting requests and bookings.
        </Text>
        <Button title="Update now" variant="cta" className="mt-6" onPress={openStore} />
      </View>
    );
  }

  const later = () => {
    setState('ok');
    SecureStore.setItemAsync(LATER_KEY, String(Date.now())).catch(() => {});
  };

  return (
    <View className="flex-1">
      {children}
      {state === 'available' ? (
        <View className="absolute inset-0 justify-end bg-black/40">
          <View className="rounded-t-[24px] bg-white px-6 pt-6" style={{ paddingBottom: insets.bottom + 18 }}>
            <Text className="font-xheavy text-[19px] text-ink">Update available</Text>
            <Text className="mt-1.5 font-med text-[14px] leading-[21px] text-muted">
              A new version of the app is ready with the latest features and fixes.
            </Text>
            <Button title="Update now" variant="cta" className="mt-5" onPress={openStore} />
            <Button title="Later" variant="ghost" className="mt-1.5" onPress={later} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
