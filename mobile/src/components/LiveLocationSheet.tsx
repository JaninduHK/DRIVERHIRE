import { useState } from 'react';
import { View, Text, Pressable, Modal, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LocateFixed, X } from 'lucide-react-native';
import { updateProfile } from '../api/auth';
import { useAuth } from '../auth/AuthContext';
import { getDeviceLocation } from '../lib/location';
import { markCheckedIn } from '../lib/dailyCheckIn';
import { findLocation } from '../constants/locations';
import { colors } from '../theme/colors';
import type { User } from '../types';
import { Button } from './Button';
import { TownList } from './LocationPickerField';

const normalizeUser = (p: { user: User } | User): User =>
  p && typeof p === 'object' && 'user' in p ? (p as { user: User }).user : (p as User);

type Choice = 'device' | 'same' | 'town' | 'off';

/**
 * Where is the driver today? One tap: device location, same place as before, a
 * town, or not available. The server works out the map pin and its name.
 */
export function LiveLocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { user, setUser } = useAuth();
  const [saving, setSaving] = useState<Choice | null>(null);

  const current = user?.driverLocation?.label?.trim();
  const currentTown = findLocation(current)?.name;

  const save = async (choice: Choice, fields: () => Promise<Record<string, string>> | Record<string, string>) => {
    setSaving(choice);
    try {
      const form = new FormData();
      Object.entries(await fields()).forEach(([key, value]) => form.append(key, value));
      const updated = normalizeUser(await updateProfile(form));
      await markCheckedIn(updated.id);
      setUser(updated);
      onClose();
    } catch (err) {
      Alert.alert('Could not update', err instanceof Error ? err.message : 'Try again.');
    } finally {
      setSaving(null);
    }
  };

  const useDevice = () =>
    save('device', async () => {
      const { latitude, longitude } = await getDeviceLocation().catch(() => {
        throw new Error('We could not read your location. Turn on location for this app, or choose your town from the list.');
      });
      return { currentLatitude: String(latitude), currentLongitude: String(longitude), shareLiveLocation: 'true' };
    });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View className="flex-1 justify-end bg-ink/45">
          <View className="h-[86%] rounded-t-[24px] bg-white pt-5">
            <View className="flex-row items-start justify-between gap-3 px-4">
              <View className="flex-1">
                <Text className="font-xheavy text-[19px] text-ink">Where are you today?</Text>
                <Text className="mt-1 font-med text-[13px] leading-[19px] text-muted">
                  Travellers see this on the live map, so they can find drivers near them.
                </Text>
              </View>
              <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" className="h-9 w-9 items-center justify-center rounded-xl bg-hairline">
                <X size={16} color={colors.ink} strokeWidth={2} />
              </Pressable>
            </View>

            <View className="gap-2 px-4 pt-4">
              <Button
                title="Use my current location"
                variant="cta"
                leftIcon={<LocateFixed size={17} color="#fff" strokeWidth={2} />}
                loading={saving === 'device'}
                disabled={saving !== null}
                onPress={useDevice}
              />
              {current ? (
                <Button
                  title={`Same as before: ${current}`}
                  variant="secondary"
                  loading={saving === 'same'}
                  disabled={saving !== null}
                  onPress={() => save('same', () => ({ currentLocationLabel: current, shareLiveLocation: 'true' }))}
                />
              ) : null}
            </View>

            <Text className="mt-4 px-4 font-heavy text-[12.5px] text-ink-soft">Or choose your town</Text>
            <View className="min-h-0 flex-1">
              <TownList
                selected={currentTown}
                disabled={saving !== null}
                onSelect={(name) => save('town', () => ({ currentTown: name, shareLiveLocation: 'true' }))}
              />
            </View>

            <View className="border-t border-line px-4 pt-2" style={{ paddingBottom: insets.bottom + 8 }}>
              <Button
                title="I'm not available today"
                variant="ghost"
                textClassName="!text-muted"
                loading={saving === 'off'}
                disabled={saving !== null}
                onPress={() => save('off', () => ({ shareLiveLocation: 'false' }))}
              />
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
