import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from './Button';
import type { User } from '../types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ['2026-11', 'trip of 10–12 Jan 2027'] -> 'November 2026, trip of 10–12 Jan 2027'
const formatPeriods = (periods?: string[]) => {
  const names = (periods ?? []).map((key) => {
    const [year, month] = key.split('-').map(Number);
    return MONTHS[month - 1] ? `${MONTHS[month - 1]} ${year}` : key;
  });
  return names.length ? names.join(', ') : 'a previous trip';
};

/** Shown while the account is frozen for unpaid commission. */
export function FrozenNotice({ driver }: { driver?: User | null }) {
  const router = useRouter();
  if (!driver?.commissionFrozenAt) return null;
  return (
    <View accessibilityRole="alert" className="mb-3 rounded-[18px] border border-[#fecdd3] bg-[#fff1f2] p-4">
      <Text className="font-xheavy text-[15px] text-[#9f1239]">Your account is frozen</Text>
      <Text className="mt-1 font-med text-[13px] leading-[19px] text-[#9f1239]">
        Commission for {formatPeriods(driver.commissionFrozenPeriods)} is unpaid. You can&apos;t send quotes or messages, travellers
        can&apos;t book you, and your profile is hidden. Pay and upload the slip to unfreeze your account.
      </Text>
      <Button title="Pay commission" className="mt-3 self-start !bg-[#e11d48]" onPress={() => router.push('/(app)/earnings')} />
    </View>
  );
}
