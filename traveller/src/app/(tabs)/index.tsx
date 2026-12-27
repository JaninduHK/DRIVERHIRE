import { View, Text, Pressable, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, ChevronRight, MessageSquareQuote, Sparkles } from 'lucide-react-native';
import { Header, Body, Btn, Loading, ErrorState } from '../../components/ui';
import { DriverRailCard, VehicleRailCard } from '../../components/cards';
import { Firework } from '../../components/Firework';
import { useDrivers, useVehicles } from '../../hooks/queries';
import { useQuoteDraft } from '../../lib/quoteDraft';
import { useRequireAuth } from '../../hooks/useRequireAuth';
import { colors } from '../../theme/colors';
import type { Driver } from '../../types';

// Featured first, then by reviews: the same idea as the website's directory.
const topDrivers = (drivers: Driver[]) =>
  [...drivers]
    .filter((d) => !d.notTakingBookings)
    .sort((a, b) => Number(b.featured) - Number(a.featured) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0))
    .slice(0, 8);

function RailHead({ title, action, onPress }: { title: string; action: string; onPress: () => void }) {
  return (
    <View className="flex-row items-center justify-between pl-[18px] pr-1.5">
      <Text className="font-xheavy text-[19px] text-ink" style={{ letterSpacing: -0.4 }}>
        {title}
      </Text>
      <Pressable onPress={onPress} className="min-h-[44px] flex-row items-center gap-0.5 rounded-[10px] px-2 active:opacity-70">
        <Text className="font-heavy text-[13.5px] text-brand-deep">{action}</Text>
        <ChevronRight size={17} color={colors.deep} strokeWidth={2.2} />
      </Pressable>
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const requireAuth = useRequireAuth();
  const { reset } = useQuoteDraft();
  const drivers = useDrivers();
  const vehicles = useVehicles();

  const newQuote = () =>
    requireAuth(() => {
      reset();
      router.push('/quote');
    }, 'Sign in to get quotes from Sri Lanka drivers');

  return (
    <View className="flex-1 bg-canvas">
      <Header pb={46}>
        <View className="absolute right-2" style={{ top: insets.top + 4 }} pointerEvents="none">
          <Firework />
        </View>
        <View className="mt-1.5 flex-row items-center gap-1.5 self-start rounded-full px-2.5 py-[5px]" style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}>
          <Sparkles size={13} color="#ffd75e" strokeWidth={2.2} />
          <Text className="font-xheavy text-[11.5px] tracking-[0.9px] text-white">HAPPY NEW YEAR</Text>
        </View>
        <Text className="mt-3 font-xheavy text-[30px] leading-[34px] text-white" style={{ letterSpacing: -0.7 }} accessibilityRole="header">
          Ring in 2027
        </Text>
        <Text className="mt-1 font-med text-[14.5px] text-white/90">Your next Sri Lanka trip awaits</Text>

        <Pressable
          onPress={newQuote}
          accessibilityRole="button"
          accessibilityLabel="Get quotes from drivers"
          className="mt-[18px] flex-row items-center gap-3 rounded-[16px] bg-white py-3 pl-3 pr-3.5 active:opacity-90"
          style={{ shadowColor: '#06321b', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 4 }}
        >
          <View className="h-11 w-11 items-center justify-center rounded-xl bg-brand-tint">
            <MessageSquareQuote size={21} color={colors.deep} strokeWidth={2} />
          </View>
          <View className="flex-1">
            <Text className="font-xheavy text-[15.5px] text-ink">Get quotes from drivers</Text>
            <Text className="mt-0.5 font-med text-[12.5px] text-muted">Free to ask · no booking fee</Text>
          </View>
          <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-btn">
            <ArrowRight size={18} color="#fff" strokeWidth={2.4} />
          </View>
        </Pressable>
      </Header>

      <Body
        onRefresh={() => {
          drivers.refetch();
          vehicles.refetch();
        }}
        refreshing={drivers.isRefetching || vehicles.isRefetching}
        gap={0}
        bottomPad={28}
      >
        <View className="-mx-4 -mt-2">
          <View className="pt-[9px]">
            <RailHead title="Drivers" action="Explore all drivers" onPress={() => router.push('/drivers')} />
            {drivers.isLoading ? (
              <Loading />
            ) : drivers.isError ? (
              <ErrorState onRetry={() => drivers.refetch()} />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 18, paddingTop: 2, paddingBottom: 14 }}>
                {topDrivers(drivers.data ?? []).map((d) => (
                  <DriverRailCard key={d.id} driver={d} onPress={() => router.push(`/drivers/${d.id}`)} />
                ))}
              </ScrollView>
            )}
          </View>
          <View className="pt-[9px]">
            <RailHead title="Vehicles" action="Explore all vehicles" onPress={() => router.push('/vehicles')} />
            {vehicles.isLoading ? (
              <Loading />
            ) : vehicles.isError ? (
              <ErrorState onRetry={() => vehicles.refetch()} />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 18, paddingTop: 2, paddingBottom: 14 }}>
                {(vehicles.data ?? [])
                  .filter((v) => !v.driver?.notTakingBookings)
                  .slice(0, 8)
                  .map((v) => (
                    <VehicleRailCard key={v.id} vehicle={v} onPress={() => router.push(`/vehicles/${v.id}`)} />
                  ))}
              </ScrollView>
            )}
          </View>
        </View>

        <View className="mt-2 overflow-hidden rounded-[20px] bg-ink px-[18px] pb-[18px] pt-5">
          {/* Soft brand circles in the corner. */}
          <View pointerEvents="none" className="absolute -right-10 -top-12 h-40 w-40 rounded-full" style={{ backgroundColor: 'rgba(16,163,90,0.20)' }} />
          <View pointerEvents="none" className="absolute -right-2 top-10 h-16 w-16 rounded-full" style={{ backgroundColor: 'rgba(46,204,113,0.14)' }} />

          <Text className="font-xheavy text-[11.5px] tracking-[1px] text-brand-bright">HOW QUOTES WORK</Text>
          <Text className="mt-1.5 font-xheavy text-[19px] text-white" style={{ letterSpacing: -0.4 }}>
            Not sure who to pick?
          </Text>
          <Text className="mt-1 font-med text-[13.5px] leading-5 text-[#c9d4dc]">Let the drivers come to you.</Text>

          <View className="mt-4 gap-3">
            {[
              'Describe your trip once: dates, route and travellers',
              'Drivers free on your dates send a fixed price',
              'Compare the offers and book the one you like',
            ].map((step, i) => (
              <View key={step} className="flex-row items-center gap-3">
                <View className="h-7 w-7 items-center justify-center rounded-full" style={{ backgroundColor: 'rgba(46,204,113,0.18)' }}>
                  <Text className="font-xheavy text-[13px] text-brand-bright">{i + 1}</Text>
                </View>
                <Text className="flex-1 font-semi text-[13.5px] leading-[19px] text-white">{step}</Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={newQuote}
            accessibilityRole="button"
            className="mt-[18px] min-h-[50px] flex-row items-center justify-center gap-2 rounded-[14px] bg-brand-btn px-5 active:bg-brand-press"
          >
            <Text className="font-xheavy text-[15.5px] text-white">Request a quote</Text>
            <ArrowRight size={18} color="#fff" strokeWidth={2.4} />
          </Pressable>
          <Text className="mt-2.5 text-center font-med text-[12px] text-[#9fb0bd]">Free to ask · no booking fee · no deposit</Text>
        </View>
      </Body>
    </View>
  );
}
