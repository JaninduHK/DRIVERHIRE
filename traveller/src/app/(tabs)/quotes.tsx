import { MessageSquareQuote } from 'lucide-react-native';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { useQueries } from '@tanstack/react-query';
import { Header, Body, Card, Btn, Tag, Stops, Loading, ErrorState, type TagTone } from '../../components/ui';
import { SignInPanel } from '../../components/SignInPanel';
import { EmptyPanel } from '../../components/EmptyPanel';
import { Avatar } from '../../components/Avatar';
import { useAuth } from '../../auth/AuthContext';
import { useBriefs, qk } from '../../hooks/queries';
import { useAskForQuote } from '../../hooks/useAskForQuote';
import { listBriefOffers } from '../../api/trips';
import { briefStops, briefTitle, guestsLabel, isPast, shortRange } from '../../lib/trip';
import type { Brief, BriefOffer } from '../../types';

const statusTag = (b: Brief): { label: string; tone: TagTone } => {
  if (b.status === 'booked') return { label: 'Booked', tone: 'green' };
  if (b.status === 'closed' || isPast(b.endDate)) return { label: 'Closed', tone: 'neutral' };
  if ((b.offersCount ?? 0) > 0) return { label: `${b.offersCount} offer${b.offersCount === 1 ? '' : 's'}`, tone: 'green' };
  return { label: 'Waiting', tone: 'amber' };
};

function RequestCard({ brief, offers }: { brief: Brief; offers?: BriefOffer[] }) {
  const router = useRouter();
  const tag = statusTag(brief);
  const has = (brief.offersCount ?? 0) > 0;
  const live = (offers ?? []).filter((o) => o.offer.status === 'pending' || o.offer.status === 'accepted');
  const lowest = live.reduce<number | null>((min, o) => (o.offer.totalPrice != null && (min == null || o.offer.totalPrice < min) ? o.offer.totalPrice : min), null);
  const open = () => router.push(`/offers/${brief.id}`);

  return (
    <Card onPress={has ? open : undefined}>
      <View className="flex-row items-center gap-[11px]">
        <Text className="flex-1 font-xheavy text-[16px] text-ink" numberOfLines={1}>
          {briefTitle(brief)}
        </Text>
        <Tag label={tag.label} tone={tag.tone} />
      </View>
      <View className="mb-3.5 mt-1.5 flex-row gap-3.5">
        <Text className="font-semi text-[13px] text-ink-soft">{shortRange(brief.startDate, brief.endDate)}</Text>
        <Text className="font-semi text-[13px] text-ink-soft">{guestsLabel(brief.adults, brief.children)}</Text>
      </View>
      <Stops stops={briefStops(brief)} />
      {has ? (
        <>
          <View className="mt-3.5 flex-row items-center gap-[11px] border-t border-hairline pt-[13px]">
            <View className="flex-row">
              {(offers ?? []).slice(0, 3).map((o, i) => (
                <View key={o.messageId} style={{ marginLeft: i === 0 ? 0 : -12 }} className="rounded-[15px] border-2 border-white">
                  {o.driver.profilePhoto ? (
                    <Image source={{ uri: o.driver.profilePhoto }} style={{ width: 34, height: 34, borderRadius: 12 }} contentFit="cover" />
                  ) : (
                    <Avatar name={o.driver.name} size={34} rounded={12} />
                  )}
                </View>
              ))}
            </View>
            <View className="flex-1">
              <Text className="font-med text-[12.5px] text-muted">{lowest != null ? 'Lowest price' : 'Offers'}</Text>
              <Text className="font-xheavy text-[18px] text-ink">{lowest != null ? `From $${Math.round(lowest)}` : `${brief.offersCount} received`}</Text>
            </View>
          </View>
          <Btn title="Compare offers" className="mt-[11px]" onPress={open} />
        </>
      ) : brief.status === 'open' && !isPast(brief.endDate) ? (
        <Text className="mt-2.5 font-med text-[13px] leading-5 text-ink-soft">
          With drivers who are free on your dates. The first offer usually lands within 30 minutes.
        </Text>
      ) : null}
    </Card>
  );
}

export default function Quotes() {
  const { isSignedIn } = useAuth();
  const askForQuote = useAskForQuote();
  const briefs = useBriefs();
  const list = briefs.data ?? [];
  // Offers for requests that have some, so cards can show faces and the lowest price.
  const offerQueries = useQueries({
    queries: list
      .filter((b) => (b.offersCount ?? 0) > 0)
      .slice(0, 10)
      .map((b) => ({ queryKey: qk.briefOffers(b.id), queryFn: () => listBriefOffers(b.id) })),
  });
  const offersFor = (id: string) => offerQueries.find((q) => q.data?.brief?.id === id)?.data?.offers;

  return (
    <View className="flex-1 bg-canvas">
      <Header
        title="Quote requests"
        subtitle="Free to ask, no booking fee"
        titleSize={25}
        right={isSignedIn ? <Btn title="New request" variant="white" onPress={() => askForQuote(null)} /> : null}
      />
      {!isSignedIn ? (
        <Body>
          <SignInPanel Icon={MessageSquareQuote} title="Your quote requests live here" text="Describe your trip once. Drivers who are free on your dates send a fixed price, and you compare the offers side by side." reason="Sign in to get quotes from Sri Lanka drivers" />
        </Body>
      ) : (
        <Body onRefresh={() => briefs.refetch()} refreshing={briefs.isRefetching}>
          {briefs.isLoading ? (
            <Loading />
          ) : briefs.isError ? (
            <ErrorState onRetry={() => briefs.refetch()} />
          ) : list.length === 0 ? (
            <EmptyPanel
              Icon={MessageSquareQuote}
              title="No quote requests yet"
              text="Let the drivers come to you."
              steps={[
                'Describe your trip once: dates, route and travellers',
                'Drivers free on your dates send a fixed price',
                'Compare the offers and book the one you like',
              ]}
              action="Request a quote"
              onAction={() => askForQuote(null)}
              note="Free to ask · no booking fee · no deposit"
            />
          ) : (
            list.map((b) => <RequestCard key={b.id} brief={b} offers={offersFor(b.id)} />)
          )}
        </Body>
      )}
    </View>
  );
}
