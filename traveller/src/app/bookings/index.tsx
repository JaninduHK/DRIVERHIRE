import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, Body, Card, Tag, SectionTitle, Loading, ErrorState, Empty } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { useBookings } from '../../hooks/queries';
import { bookingTag, isUpcoming } from '../../lib/bookings';
import { shortRange } from '../../lib/trip';
import type { Booking } from '../../types';

function BookingCard({ b }: { b: Booking }) {
  const router = useRouter();
  const tag = bookingTag(b);
  return (
    <Card onPress={() => router.push(`/bookings/${b.id}`)} className="p-[15px]">
      <View className="flex-row items-center gap-[11px]">
        <Text className="flex-1 font-xheavy text-[16px] text-ink" numberOfLines={1}>
          {[b.startPoint, b.endPoint].filter(Boolean).join(' to ') || b.vehicle?.model || 'Trip'}
        </Text>
        <Tag {...tag} />
      </View>
      <View className="mt-3 flex-row items-center gap-[11px] border-t border-hairline pt-3">
        <Avatar name={b.driver?.name} uri={b.driver?.profilePhoto} size={42} rounded={13} />
        <View className="min-w-0 flex-1">
          <Text className="font-xheavy text-[14px] text-ink">{shortRange(b.startDate, b.endDate)}</Text>
          <Text className="font-med text-[12.5px] text-muted" numberOfLines={1}>
            {[b.driver?.name, b.vehicle?.model].filter(Boolean).join(', ')}
          </Text>
        </View>
        <Text className="font-xheavy text-[19px] text-ink">${Math.round(b.payableTotal || b.totalPrice)}</Text>
      </View>
    </Card>
  );
}

export default function MyBookings() {
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useBookings();
  const all = data ?? [];
  const upcoming = all.filter(isUpcoming).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = all.filter((b) => !isUpcoming(b));

  return (
    <View className="flex-1 bg-canvas">
      <Header back title="My bookings" />
      <Body onRefresh={refetch} refreshing={isRefetching}>
        {isLoading ? (
          <Loading />
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : (
          <>
            <Text className="mx-0.5 font-xheavy text-[16px] text-ink">Upcoming</Text>
            {upcoming.length ? (
              upcoming.map((b) => <BookingCard key={b.id} b={b} />)
            ) : (
              <Card>
                <Empty title="No upcoming bookings" text="Accept an offer and your trip shows up here." action="See my requests" onAction={() => router.push('/quotes')} />
              </Card>
            )}
            {past.length ? <SectionTitle>Past</SectionTitle> : null}
            {past.map((b) => (
              <BookingCard key={b.id} b={b} />
            ))}
          </>
        )}
      </Body>
    </View>
  );
}
