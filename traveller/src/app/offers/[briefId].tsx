import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Clock } from 'lucide-react-native';
import { Header, Body, Card, Btn, ChipBtn, Stops, Loading, ErrorState, Empty, Note, SuccessBox, Rating } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { OfferInclusionList } from '../../components/OfferInclusions';
import { AcceptSheet, DeclineSheet, type AcceptTarget } from '../../components/OfferSheets';
import { useBriefOffers } from '../../hooks/queries';
import { offerExpiryNotice, offerExpiryColors } from '../../lib/offerExpiry';
import { briefStops, briefTitle, firstName, guestsLabel, shortRange, tripDays } from '../../lib/trip';
import type { BriefOffer } from '../../types';

type Sort = 'price' | 'rating';

function OfferCard({
  item,
  best,
  booked,
  onAccept,
  onDecline,
}: {
  item: BriefOffer;
  best: boolean;
  booked: boolean;
  onAccept: () => void;
  onDecline: () => void;
}) {
  const router = useRouter();
  const o = item.offer;
  const days = tripDays(o.startDate, o.endDate);
  const img = item.vehicle?.images?.[0];
  const expiry = offerExpiryNotice(o);
  const open = o.status === 'pending' && expiry?.tone !== 'expired';
  const accepted = o.status === 'accepted';
  const chat = () => item.conversationId && router.push(`/chat/${item.conversationId}`);

  return (
    <Card className={`p-3.5 ${best ? 'border-2 border-brand-deep' : ''}`}>
      {best ? (
        <View className="mb-[11px] self-start rounded-lg bg-ink px-2.5 py-[5px]">
          <Text className="font-xheavy text-[12px] text-white">Lowest price</Text>
        </View>
      ) : null}
      <Pressable onPress={() => router.push(`/drivers/${item.driver.id}`)} className="flex-row items-center gap-[11px]">
        <Avatar name={item.driver.name} uri={item.driver.profilePhoto} size={46} rounded={14} />
        <View className="flex-1">
          <Text className="font-xheavy text-[15.5px] text-ink" numberOfLines={1}>
            {item.driver.name}
          </Text>
          <Rating score={item.driver.reviewScore} count={item.driver.reviewCount || undefined} />
        </View>
        <View className="items-end">
          <Text className="font-xheavy text-[22px] text-ink" style={{ letterSpacing: -0.4 }}>
            ${Math.round(o.totalPrice ?? 0)}
          </Text>
          {days > 1 ? <Text className="font-med text-[12.5px] text-muted">${Math.round((o.totalPrice ?? 0) / days)} /day</Text> : null}
        </View>
      </Pressable>

      <View className="mt-3 flex-row items-center gap-[11px] rounded-[13px] bg-chip p-[9px]">
        {img ? <Image source={{ uri: img }} style={{ width: 92, height: 62, borderRadius: 9 }} contentFit="cover" /> : null}
        <View className="flex-1">
          <Text className="font-xheavy text-[13.5px] text-ink">{item.vehicle?.model ?? 'Vehicle'}</Text>
          <Text className="font-med text-[12.5px] text-muted">
            {[item.vehicle?.seats ? `${item.vehicle.seats} seats` : null, o.totalKms ? `${o.totalKms} km included` : null].filter(Boolean).join(', ')}
          </Text>
          {o.pricePerExtraKm ? <Text className="font-med text-[12.5px] text-muted">Then ${o.pricePerExtraKm.toFixed(2)} per km</Text> : null}
        </View>
      </View>

      <OfferInclusionList inclusions={o.inclusions} className="mt-3" />
      {item.note ? <Text className="mt-2 font-med text-[13px] leading-[19px] text-ink-soft">&ldquo;{item.note}&rdquo;</Text> : null}

      {expiry && !accepted ? (
        <View className="mt-2.5 flex-row items-center gap-1 self-start rounded-lg px-2 py-1" style={{ backgroundColor: offerExpiryColors(expiry.tone).bg }}>
          <Clock size={11} color={offerExpiryColors(expiry.tone).fg} strokeWidth={2.4} />
          <Text className="font-heavy text-[11px]" style={{ color: offerExpiryColors(expiry.tone).fg }}>
            {expiry.text}
          </Text>
        </View>
      ) : null}
      {o.status === 'declined' ? <Text className="mt-2.5 font-heavy text-[12.5px] text-muted">You declined this offer</Text> : null}

      {accepted ? (
        <>
          <SuccessBox>Booked. {firstName(item.driver.name)} has your contact details.</SuccessBox>
          <View className="mt-3 flex-row gap-2">
            <Btn title="Chat" variant="secondary" flex onPress={chat} />
            <Btn title="View booking" flex onPress={() => router.push('/bookings')} />
          </View>
        </>
      ) : open && !booked ? (
        <>
          <View className="mt-3 flex-row gap-2">
            <Btn title="Chat" variant="secondary" flex onPress={chat} />
            <Btn title="Accept offer" flex onPress={onAccept} />
          </View>
          <Btn title="Not for me" variant="text" className="mt-1" onPress={onDecline} />
        </>
      ) : (
        <Btn title="Chat" variant="secondary" className="mt-3" onPress={chat} />
      )}
    </Card>
  );
}

export default function CompareOffers() {
  const { briefId } = useLocalSearchParams<{ briefId: string }>();
  const router = useRouter();
  const { data, isLoading, isError, refetch, isRefetching } = useBriefOffers(String(briefId));
  const [sort, setSort] = useState<Sort>('price');
  const [accept, setAccept] = useState<AcceptTarget | null>(null);
  const [decline, setDecline] = useState<BriefOffer | null>(null);

  const brief = data?.brief;
  const offers = useMemo(() => {
    const list = [...(data?.offers ?? [])];
    // Live offers first, then the rest.
    const rank = (o: BriefOffer) => (o.offer.status === 'accepted' ? 0 : o.offer.status === 'pending' ? 1 : 2);
    return list.sort((a, b) => {
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (sort === 'rating') return (b.driver.reviewScore ?? 0) - (a.driver.reviewScore ?? 0) || (b.driver.reviewCount ?? 0) - (a.driver.reviewCount ?? 0);
      return (a.offer.totalPrice ?? 0) - (b.offer.totalPrice ?? 0);
    });
  }, [data?.offers, sort]);
  const pending = offers.filter((o) => o.offer.status === 'pending');
  const lowestId = pending.length > 1 ? [...pending].sort((a, b) => (a.offer.totalPrice ?? 0) - (b.offer.totalPrice ?? 0))[0]?.messageId : null;
  const booked = brief?.status === 'booked' || offers.some((o) => o.offer.status === 'accepted');

  return (
    <View className="flex-1 bg-canvas">
      <Header
        back
        title={brief ? briefTitle(brief) : 'Offers'}
        subtitle={brief ? [shortRange(brief.startDate, brief.endDate), guestsLabel(brief.adults, brief.children)].filter(Boolean).join(', ') : undefined}
      />
      <Body onRefresh={refetch} refreshing={isRefetching}>
        {isLoading ? (
          <Loading />
        ) : isError || !brief ? (
          <ErrorState onRetry={refetch} />
        ) : (
          <>
            <Card>
              <Stops stops={briefStops(brief)} />
            </Card>
            <View className="flex-row items-center gap-[11px]">
              <Text className="ml-0.5 flex-1 font-xheavy text-[16px] text-ink">
                {offers.length} offer{offers.length === 1 ? '' : 's'}
              </Text>
              <ChipBtn small label="Lowest price" on={sort === 'price'} onPress={() => setSort('price')} />
              <ChipBtn small label="Top rated" on={sort === 'rating'} onPress={() => setSort('rating')} />
            </View>
            {offers.length === 0 ? (
              <Card>
                <Empty title="No offers yet" text="We will send you an alert when the first driver sends a price." />
              </Card>
            ) : (
              offers.map((item) => (
                <OfferCard
                  key={item.messageId}
                  item={item}
                  best={item.messageId === lowestId}
                  booked={booked}
                  onDecline={() => setDecline(item)}
                  onAccept={() =>
                    item.vehicle &&
                    setAccept({
                      offerId: item.messageId,
                      vehicleId: item.vehicle.id,
                      driverName: item.driver.name,
                      driverPhoto: item.driver.profilePhoto,
                      vehicleModel: item.vehicle.model,
                      offer: item.offer,
                      trip: { from: brief.startLocation, to: brief.endLocation, adults: brief.adults, children: brief.children },
                    })
                  }
                />
              ))
            )}
            <Note left>Prices are fixed for the dates and kilometres shown. Site tickets and tips are extra.</Note>
          </>
        )}
      </Body>

      <AcceptSheet
        target={accept}
        onClose={() => setAccept(null)}
        onBooked={(bookingId) => {
          setAccept(null);
          refetch();
          router.push(bookingId ? `/bookings/${bookingId}` : '/bookings');
        }}
      />
      <DeclineSheet
        offerId={decline?.messageId ?? null}
        driverName={decline?.driver.name ?? ''}
        onClose={() => setDecline(null)}
        onDone={() => {
          setDecline(null);
          refetch();
        }}
      />
    </View>
  );
}
