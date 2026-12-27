import { useState } from 'react';
import { View, Text, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, Body, Card, Field, Foot, Btn, ErrorBox, Note, SectionTitle } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { updateProfile } from '../api/account';

export default function PersonalDetails() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [home, setHome] = useState(user?.address ?? '');
  const [phone, setPhone] = useState(user?.contactNumber ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!name.trim()) return setError('Add your name.');
    setBusy(true);
    setError(null);
    try {
      const res = await updateProfile({ name: name.trim(), address: home.trim(), contactNumber: phone.trim() });
      setUser('user' in res ? res.user : res);
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-canvas" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header back title="Personal details" />
      <Body>
        <Card className="gap-[13px]">
          <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" />
          <Field label="Home base" value={home} onChangeText={setHome} placeholder="e.g. Berlin, Germany" autoCapitalize="words" />
        </Card>
        <SectionTitle>How drivers reach you</SectionTitle>
        <Card className="gap-[13px]">
          <View>
            <Text className="mb-[5px] font-heavy text-[12.5px] text-ink-soft">Email</Text>
            <Text className="font-semi text-[15px] text-ink">{user?.email}</Text>
          </View>
          <Field label="Phone or WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+49 151 2345 6789" />
          <Note left>Shared with a driver only after your booking is confirmed.</Note>
        </Card>
        <ErrorBox message={error} />
      </Body>
      <Foot>
        <Btn title="Save changes" big loading={busy} onPress={save} />
      </Foot>
    </KeyboardAvoidingView>
  );
}
