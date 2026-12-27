import { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, ChevronRight, Heart, LogOut, Mail, Phone, Trash2, UserRound, FileText, type LucideIcon } from 'lucide-react-native';
import { Header, HeaderButton, Body, Card, Btn, Stops, Tag, SectionTitle, Empty } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { SignInPanel } from '../../components/SignInPanel';
import { Toggle } from '../../components/Toggle';
import { useAuth } from '../../auth/AuthContext';
import { useBookings, useBriefs } from '../../hooks/queries';
import { useSaved } from '../../lib/saved';
import { getPref, setPref } from '../../lib/prefs';
import { registerForPushNotifications, removePushRegistration, getCurrentPushToken, isPushSupported } from '../../lib/push';
import { initials } from '../../lib/format';
import { shortRange } from '../../lib/trip';
import { bookingTag, isUpcoming } from '../../lib/bookings';
import { colors } from '../../theme/colors';

function Row({ Icon, title, sub, onPress, right }: { Icon: LucideIcon; title: string; sub?: string; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} className="min-h-[60px] flex-row items-center gap-3 bg-white px-3.5 py-3 active:bg-[#f5f9f7]">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-brand-wash">
        <Icon size={19} color={colors.deep} strokeWidth={2} />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-xheavy text-[14.5px] text-ink">{title}</Text>
        {sub ? (
          <Text className="font-med text-[12.5px] text-muted" numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <ChevronRight size={18} color={colors.muted} /> : null)}
    </Pressable>
  );
}

const Divider = () => <View className="h-px bg-hairline" />;

function Support() {
  return (
    <>
      <SectionTitle>Support</SectionTitle>
      <Card pad={false} className="overflow-hidden">
        <Row Icon={Phone} title="Call us, any hour" sub="+94 76 3021 483" onPress={() => Linking.openURL('tel:+94763021483')} />
        <Divider />
        <Row Icon={Mail} title="Email us" sub="hello@carwithdriver.lk" onPress={() => Linking.openURL('mailto:hello@carwithdriver.lk')} />
        <Divider />
        <Row Icon={FileText} title="Terms and privacy" sub="carwithdriver.lk" onPress={() => Linking.openURL('https://carwithdriver.lk/terms')} />
      </Card>
    </>
  );
}

export default function Profile() {
  const router = useRouter();
  const { user, isSignedIn, logout } = useAuth();
  const bookings = useBookings();
  const briefs = useBriefs();
  const { drivers: savedDrivers } = useSaved();
  const [alerts, setAlerts] = useState(true);

  useEffect(() => {
    getPref('alerts').then((v) => setAlerts(v !== 'off'));
  }, []);

  const toggleAlerts = async (on: boolean) => {
    setAlerts(on);
    setPref('alerts', on ? 'on' : 'off');
    if (on) await registerForPushNotifications();
    else await removePushRegistration(getCurrentPushToken());
  };

  if (!isSignedIn || !user) {
    return (
      <View className="flex-1 bg-canvas">
        <Header title="Profile" titleSize={25} subtitle="Browsing as a guest" />
        <Body>
          <SignInPanel Icon={UserRound} title="Plan your trip with an account" text="Get quotes, chat with drivers and keep your bookings in one place." />
          <Card pad={false} className="overflow-hidden">
            <Row Icon={Heart} title="Saved drivers" sub={`${savedDrivers.length} saved on this phone`} onPress={() => router.push('/saved')} />
          </Card>
          <Support />
        </Body>
      </View>
    );
  }

  const all = bookings.data ?? [];
  const upcoming = all.filter(isUpcoming).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const next = upcoming[0];
  const others = all.filter((b) => b.id !== next?.id).slice(0, 3);
  const newOffers = (briefs.data ?? []).filter((b) => b.status === 'open').reduce((n, b) => n + (b.offersCount ?? 0), 0);

  const confirmLogout = () =>
    Alert.alert('Log out?', 'You can sign back in any time with the same email.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => logout() },
    ]);

  return (
    <View className="flex-1 bg-canvas">
      <Header pb={62}>
        <View className="mt-3 flex-row items-center gap-[11px]">
          <View className="h-[60px] w-[60px] items-center justify-center rounded-[18px] bg-white">
            {user.profilePhoto ? (
              <Avatar name={user.name} uri={user.profilePhoto} size={60} rounded={18} />
            ) : (
              <Text className="font-xheavy text-[20px] text-brand-deep">{initials(user.name)}</Text>
            )}
          </View>
          <View className="min-w-0 flex-1">
            <Text className="font-xheavy text-[23px] text-white" numberOfLines={1} style={{ letterSpacing: -0.4 }}>
              {user.name}
            </Text>
            <Text className="mt-0.5 font-med text-[13.5px] text-white" numberOfLines={1}>
              {user.address || user.email}
            </Text>
          </View>
          <HeaderButton title="Edit" onPress={() => router.push('/details')} />
        </View>
      </Header>
      <Body overlap={44} onRefresh={() => { bookings.refetch(); briefs.refetch(); }} refreshing={bookings.isRefetching}>
        <Card pad={false} className="flex-row p-1.5">
          {[
            { n: upcoming.length, l: 'Upcoming', go: () => router.push('/bookings') },
            { n: newOffers, l: 'Offers', go: () => router.push('/quotes') },
            { n: savedDrivers.length, l: 'Saved', go: () => router.push('/saved') },
          ].map((s) => (
            <Pressable key={s.l} onPress={s.go} className="min-h-[66px] flex-1 items-center justify-center rounded-[13px] active:bg-chip">
              <Text className="font-xheavy text-[22px] text-ink">{s.n}</Text>
              <Text className="font-semi text-[12px] text-muted">{s.l}</Text>
            </Pressable>
          ))}
        </Card>

        <SectionTitle right={<Text onPress={() => router.push('/bookings')} className="font-heavy text-[13.5px] text-brand-deep">See all</Text>}>
          My bookings
        </SectionTitle>
        {next ? (
          <View className="rounded-[20px] bg-ink p-4">
            <View className="flex-row items-center">
              <Text className="flex-1 font-xheavy text-[14.5px] text-white">Next up</Text>
              <Tag {...bookingTag(next)} />
            </View>
            <View className="mt-3.5">
              <Stops dark stops={[next.startPoint || 'Pick-up', next.endPoint || 'Drop-off']} />
            </View>
            <View className="mt-3.5 flex-row items-center gap-3 border-t border-[#2c3f50] pt-3.5">
              <Avatar name={next.driver?.name} uri={next.driver?.profilePhoto} size={42} rounded={13} />
              <View className="min-w-0 flex-1">
                <Text className="font-xheavy text-[14.5px] text-white">{shortRange(next.startDate, next.endDate)}</Text>
                <Text className="font-med text-[12px] text-muted-pale" numberOfLines={1}>
                  {[next.driver?.name, next.vehicle?.model].filter(Boolean).join(', ')}
                </Text>
              </View>
              <Text className="font-xheavy text-[19px] text-white">${Math.round(next.payableTotal || next.totalPrice)}</Text>
            </View>
            <View className="mt-3 flex-row gap-2">
              {next.conversationId ? (
                <Btn title="Message" variant="outlineDark" flex onPress={() => router.push(`/chat/${next.conversationId}`)} />
              ) : null}
              <Btn title="View booking" variant="white" flex onPress={() => router.push(`/bookings/${next.id}`)} />
            </View>
          </View>
        ) : null}
        {others.length ? (
          <Card pad={false} className="overflow-hidden">
            {others.map((b, i) => (
              <View key={b.id}>
                {i > 0 ? <Divider /> : null}
                <Pressable onPress={() => router.push(`/bookings/${b.id}`)} className="min-h-[60px] flex-row items-center gap-3 bg-white px-3.5 py-3 active:bg-[#f5f9f7]">
                  <Avatar name={b.driver?.name} uri={b.driver?.profilePhoto} size={40} rounded={12} />
                  <View className="min-w-0 flex-1">
                    <Text className="font-xheavy text-[14.5px] text-ink" numberOfLines={1}>
                      {b.driver?.name ?? 'Booking'}
                    </Text>
                    <Text className="font-med text-[12.5px] text-muted">{shortRange(b.startDate, b.endDate)}</Text>
                  </View>
                  <Tag {...bookingTag(b)} />
                </Pressable>
              </View>
            ))}
          </Card>
        ) : !next ? (
          <Card>
            <Empty title="No bookings yet" text="Accept an offer and your trip shows up here." />
          </Card>
        ) : null}

        <SectionTitle>Account</SectionTitle>
        <Card pad={false} className="overflow-hidden">
          <Row Icon={UserRound} title="Personal details" sub={user.email} onPress={() => router.push('/details')} />
          <Divider />
          <Row Icon={Heart} title="Saved drivers" sub={`${savedDrivers.length} saved`} onPress={() => router.push('/saved')} />
          {isPushSupported ? (
            <>
              <Divider />
              <Row Icon={Bell} title="Alerts" sub="New offers, driver replies and booking updates" right={<Toggle value={alerts} onChange={toggleAlerts} />} />
            </>
          ) : null}
        </Card>

        <Support />

        <Pressable onPress={confirmLogout} className="mt-1.5 min-h-[50px] flex-row items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#ecc9d0] bg-white active:opacity-80">
          <LogOut size={18} color={colors.crimson} strokeWidth={2} />
          <Text className="font-heavy text-[14.5px] text-crimson">Log out</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/delete-account')} className="mt-1 flex-row items-center justify-center gap-1.5 py-3 active:opacity-70">
          <Trash2 size={14} color={colors.muted} strokeWidth={2} />
          <Text className="font-heavy text-[12.5px] text-muted">Delete my account</Text>
        </Pressable>
      </Body>
    </View>
  );
}
