import { useState } from 'react';
import { View, Text, Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Phone, Star } from 'lucide-react-native';
import { Header, Body, Card, Btn, Tag, Stops, SectionTitle, KeyValues, Loading, ErrorState, Note, Sheet, ErrorBox, Field } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { OfferInclusionList } from '../../components/OfferInclusions';
import { useBookings, qk } from '../../hooks/queries';
import { useAskForQuote } from '../../hooks/useAskForQuote';
import { cancelBooking } from '../../api/trips';
import { bookingTag, isUpcoming } from '../../lib/bookings';
import { daysLabel, firstName, guestsLong, shortRange, tripDays } from '../../lib/trip';
import { colors } from '../../theme/colors';

const DAY_MS = 24 * 60 * 60 * 1000;

export default function BookingDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const askForQuote = useAskForQuote();
  const { data, isLoading, isError, refetch } = useBookings();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const b = (data ?? []).find((x) => x.id === id);

  if (isLoading || isError || !b) {
    return (
      <View className="flex-1 bg-canvas">
        <Header back title="Booking" />
        <Body>{isLoading ? <Loading /> : <ErrorState message={isError ? undefined : 'This booking could not be found.'} onRetry={refetch} />}</Body>
      </View>
    );
  }

  const days = b.totalDays || tripDays(b.startDate, b.endDate);
  const tag = bookingTag(b);
  const live = isUpcoming(b);
  const done = tag.label === 'Completed';
  const first = firstName(b.driver?.name);
  const total = b.payableTotal || b.totalPrice;
  const phone = b.status === 'confirmed' ? b.driver?.contactNumber : '';
  // Free cancellation up to 2 days before the start (platform rule).
  const freeCancel = new Date(b.startDate).getTime() - Date.now() >= 2 * DAY_MS;

  const doCancel = async () => {
    setBusy(true);
    setError(null);
    try {
      await cancelBooking(b.id, reason.trim() || 'Cancelled in the app');
      queryClient.invalidateQueries({ queryKey: qk.bookings });
      queryClient.invalidateQueries({ queryKey: ['me'] });
      setCancelOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not cancel. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="flex-1 bg-canvas">
      <Header back title={[b.startPoint, b.endPoint].filter(Boolean).join(' to ') || 'Your booking'} subtitle={shortRange(b.startDate, b.endDate)} />
      <Body onRefresh={refetch}>
        <Card>
          <View className="mb-3.5 flex-row items-center">
            <Text className="flex-1 font-xheavy text-[14.5px] text-ink">Route</Text>
            <Tag {...tag} />
          </View>
          <Stops stops={[b.startPoint || 'Pick-up', b.endPoint || 'Drop-off']} />
        </Card>

        <Card>
          <View className="flex-row items-center gap-[11px]">
            <Avatar name={b.driver?.name} uri={b.driver?.profilePhoto} size={46} rounded={14} />
            <View className="flex-1">
              <Text className="font-xheavy text-[15.5px] text-ink">{b.driver?.name ?? 'Your driver'}</Text>
              <Text className="font-med text-[12.5px] text-muted">{b.vehicle?.model}</Text>
            </View>
          </View>
          <View className="mt-3 flex-row gap-2">
            {phone ? (
              <Btn title="Call" flex icon={<Phone size={16} color="#fff" strokeWidth={2.2} />} onPress={() => Linking.openURL(`tel:${phone.replace(/\s+/g, '')}`)} />
            ) : null}
            {b.conversationId ? <Btn title="Message" variant="secondary" flex onPress={() => router.push(`/chat/${b.conversationId}`)} /> : null}
          </View>
          {phone ? <Text className="mt-2 font-med text-[12.5px] text-muted">{phone}</Text> : null}
        </Card>

        <SectionTitle>Trip details</SectionTitle>
        <Card>
          <KeyValues
            rows={[
              { k: 'Dates', v: shortRange(b.startDate, b.endDate) },
              { k: 'Length', v: daysLabel(days) },
              ...(b.startPoint ? [{ k: 'Pick-up place', v: b.startPoint }] : []),
              ...(b.arrivalTime ? [{ k: 'Arrival', v: b.arrivalTime }] : []),
              ...(b.flightNumber ? [{ k: 'Flight', v: b.flightNumber }] : []),
              ...(b.adults ? [{ k: 'Guests', v: guestsLong(b.adults, b.children) }] : b.passengerSummary ? [{ k: 'Guests', v: b.passengerSummary }] : []),
            ]}
          />
          {b.offerInclusions ? <OfferInclusionList inclusions={b.offerInclusions} className="mt-3" /> : null}
        </Card>

        <SectionTitle>Payment</SectionTitle>
        <Card>
          <KeyValues
            rows={[
              { k: days > 1 && b.pricePerDay ? `${daysLabel(days)} × $${Math.round(b.pricePerDay)}` : 'Trip price', v: `$${Math.round(b.totalPrice)}` },
              ...(b.discountAmount ? [{ k: 'Discount', v: `−$${Math.round(b.discountAmount)}` }] : []),
              { k: 'Booking fee', v: '$0' },
              { k: live ? 'You pay the driver' : 'Trip total', v: `$${Math.round(total)}`, total: true },
            ]}
          />
        </Card>

        {live ? (
          <>
            <Note left>
              {days > 1
                ? 'No deposit. Pay your driver 50% on the first day and the rest on the last day.'
                : 'No deposit. Pay your driver on arrival.'}{' '}
              Free cancellation up to 2 days before the start.
            </Note>
            <Btn title="Cancel booking" variant="secondary" className="border-[#ecc9d0]" onPress={() => setCancelOpen(true)} />
          </>
        ) : null}

        {done && b.canReview ? (
          <Btn title={`Review your trip with ${first}`} big icon={<Star size={18} color="#fff" fill="#fff" />} onPress={() => router.push(`/review/${b.id}`)} />
        ) : null}
        {done && b.review ? (
          <Card>
            <Text className="font-xheavy text-[14.5px] text-ink">Your review</Text>
            <View className="mt-1.5 flex-row gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={15} color={colors.star} fill={i < b.review!.rating ? colors.star : 'none'} strokeWidth={1.6} />
              ))}
            </View>
            {b.review.comment ? <Text className="mt-1.5 font-med text-[13.5px] leading-5 text-ink-soft">{b.review.comment}</Text> : null}
            {b.review.status === 'pending' ? <Text className="mt-1.5 font-med text-[12px] text-muted">Waiting for a quick check before it goes live.</Text> : null}
          </Card>
        ) : null}
        {!live && b.driver ? (
          <Btn title={`Ask ${first} for another quote`} big variant={done && b.canReview ? 'secondary' : 'primary'} onPress={() => askForQuote({ id: b.driver!.id, name: b.driver!.name })} />
        ) : null}
      </Body>

      <Sheet visible={cancelOpen} onClose={() => setCancelOpen(false)}>
        <Text className="font-xheavy text-[21px] text-ink">Cancel this booking?</Text>
        <Text className="mt-1 font-med text-[13.5px] leading-5 text-muted">
          {shortRange(b.startDate, b.endDate)}. We will tell {first} straight away.{' '}
          {freeCancel ? 'There is no charge.' : 'Your trip starts within 2 days, so please also message your driver.'}
        </Text>
        <View className="mt-3">
          <Field label="Reason (optional)" value={reason} onChangeText={setReason} placeholder="e.g. Our plans changed" maxLength={300} />
        </View>
        <View className="mt-3">
          <ErrorBox message={error} />
        </View>
        <Btn title="Cancel booking" variant="danger" big className="mt-3" loading={busy} onPress={doCancel} />
        <Btn title="Keep booking" variant="text" className="mt-1.5" onPress={() => setCancelOpen(false)} />
      </Sheet>
    </View>
  );
}
