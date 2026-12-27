import { useState } from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, Body, Card, Foot, Btn, ErrorBox } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { deleteOwnAccount } from '../api/account';
import { removePushRegistration, getCurrentPushToken } from '../lib/push';

export default function DeleteAccount() {
  const router = useRouter();
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await removePushRegistration(getCurrentPushToken());
      await deleteOwnAccount();
      await logout();
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete your account. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <Header back title="Delete my account" />
      <Body>
        <Card>
          <Text className="font-xheavy text-[15.5px] text-ink">This cannot be undone</Text>
          <Text className="mt-2 font-med text-[14px] leading-[21px] text-ink-soft">
            We erase your name, email, phone number and chats. Bookings and reviews stay in our records without your personal
            details, because drivers and our accounts rely on them.
          </Text>
          <Text className="mt-2 font-med text-[14px] leading-[21px] text-ink-soft">
            If you have a trip coming up, cancel it first: an account cannot be deleted while a booking is still ahead.
          </Text>
        </Card>
        <ErrorBox message={error} />
      </Body>
      <Foot>
        <Btn title="Delete my account" variant="danger" big loading={busy} onPress={remove} />
        <Btn title="Keep my account" variant="text" className="mt-1.5" onPress={() => router.back()} />
      </Foot>
    </View>
  );
}
