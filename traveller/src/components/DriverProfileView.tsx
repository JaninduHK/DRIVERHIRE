import { useState } from 'react';
import { View, Text, Pressable, Share } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { BadgeCheck, Heart, Link2 } from 'lucide-react-native';
import { LICENSE_STYLE } from '../lib/license';
import { Header, HeaderIcon, Body, Card, Btn, Foot, Price, Loading, ErrorState, SectionLabel } from './ui';
import { Ticks } from './Ticks';
import { ReviewsSection } from './ReviewsSection';
import { Avatar } from './Avatar';
import { useDriver, useDriverReviews } from '../hooks/queries';
import { useSaved } from '../lib/saved';
import { useAskForQuote } from '../hooks/useAskForQuote';
import { useMessageDriver } from '../hooks/useMessageDriver';
import { driverBase, driverRate } from '../lib/catalog';
import { formatDate, formatMoney } from '../lib/format';
import { firstName } from '../lib/trip';
import { colors } from '../theme/colors';
import type { Driver } from '../types';

const CREDENTIAL_TITLES: Record<string, string> = {
  qualifications: 'Qualifications',
  experience: 'Experience',
  awards: 'Awards',
  specialties: 'Specialties',
  languages: 'Languages',
};

const profileUrl = (id: string) => `https://carwithdriver.lk/drivers/${id}`;

// Long introductions are folded to six lines with "Read more".
function About({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  return (
    <View>
      <Text
        className="font-med text-[14px] leading-[21px] text-ink-mid"
        numberOfLines={open ? undefined : 6}
        onTextLayout={(e) => {
          if (!open && e.nativeEvent.lines.length >= 6) setLong(true);
        }}
      >
        {text.trim()}
      </Text>
      {long ? (
        <Pressable onPress={() => setOpen((o) => !o)} hitSlop={8} className="mt-1.5 self-start">
          <Text className="font-heavy text-[13.5px] text-brand-dark">{open ? 'Show less' : 'Read more'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <Card className="flex-1 items-center px-2 py-3.5" pad={false}>
      <Text className="font-xheavy text-[18px] text-ink" numberOfLines={1}>
        {value}
      </Text>
      <Text className="mt-0.5 font-xheavy text-[10.5px] uppercase tracking-[0.5px] text-muted-soft">{label}</Text>
    </Card>
  );
}

function CardTitle({ children }: { children: string }) {
  return <Text className="mb-2.5 font-xheavy text-[15.5px] text-ink">{children}</Text>;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1">
      <Text className="font-xheavy text-[10.5px] uppercase tracking-[0.5px] text-muted-soft">{label}</Text>
      <Text className="mt-1 font-heavy text-[14px] text-ink" numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

/**
 * Driver profile. `fromChat` is the version opened from a conversation: it slides up
 * over the chat, marks the vehicle being discussed and ends with "Back to chat".
 */
export function DriverProfileView({ id, fromChat = false, chatVehicleId }: { id: string; fromChat?: boolean; chatVehicleId?: string }) {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useDriver(id);
  const reviews = useDriverReviews(id);
  const { isSavedDriver, toggleDriver } = useSaved();
  const askForQuote = useAskForQuote();
  const message = useMessageDriver();

  if (isLoading || isError || !data) {
    return (
      <View className="flex-1 bg-canvas">
        <Header back title="Driver profile" titleSize={16} />
        <Body>{isLoading ? <Loading /> : <ErrorState onRetry={refetch} />}</Body>
      </View>
    );
  }

  const d: Driver = data.driver;
  const vehicles = data.vehicles ?? [];
  const saved = isSavedDriver(d.id);
  const paused = Boolean(d.notTakingBookings);
  const license = d.licenseType ? LICENSE_STYLE[d.licenseType] : undefined;
  const reviewCount = d.reviewCount ?? 0;
  const list = reviews.data ?? [];
  const credentialGroups = Object.keys(CREDENTIAL_TITLES)
    .map((section) => ({ section, items: (d.credentials ?? []).filter((c) => c.section === section).map((c) => c.text) }))
    .filter((g) => g.items.length);
  const share = () =>
    Share.share({ message: `${d.name}, private driver in Sri Lanka: ${profileUrl(d.id)}`, url: profileUrl(d.id) }).catch(() => {});

  return (
    <View className="flex-1 bg-canvas">
      <Header
        back
        title="Driver profile"
        titleSize={16}
        pb={46}
        right={
          <View className="flex-row gap-2">
            {fromChat ? null : (
              <HeaderIcon
                label={saved ? 'Remove from saved' : 'Save driver'}
                onPress={() => toggleDriver(d.id)}
                icon={<Heart size={18} color="#fff" fill={saved ? '#fff' : 'none'} strokeWidth={2} />}
              />
            )}
            <HeaderIcon label="Share profile" onPress={share} icon={<Link2 size={18} color="#fff" strokeWidth={2.2} />} />
          </View>
        }
      >
        <View className="mt-4 flex-row items-center gap-3.5">
          <Avatar name={d.name} uri={d.profilePhoto} size={66} rounded={16} />
          <View className="min-w-0 flex-1">
            <View className="flex-row items-center gap-1.5">
              <Text className="flex-shrink font-xheavy text-[22px] text-white" style={{ letterSpacing: -0.4 }} numberOfLines={2}>
                {d.name}
              </Text>
              {license ? (
                <View className="h-[20px] w-[20px] items-center justify-center rounded-full bg-white">
                  <BadgeCheck size={14} color={license.icon} strokeWidth={2.4} />
                </View>
              ) : null}
            </View>
            <Text className="mt-0.5 font-semi text-[13px] text-white/90" numberOfLines={1}>
              {d.reviewScore ? `★ ${d.reviewScore.toFixed(1)} · ` : ''}
              {reviewCount} review{reviewCount === 1 ? '' : 's'} · {driverBase(d)}
            </Text>
            {license ? (
              <View className="mt-2 flex-row items-center gap-[5px] self-start rounded-full px-2.5 py-[5px]" style={{ backgroundColor: license.bg }}>
                <license.Icon size={13} color={license.icon} strokeWidth={2.4} />
                <Text className="font-heavy text-[12px]" style={{ color: license.fg }}>
                  {license.label}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </Header>

      <Body>
        <View className="flex-row gap-2.5">
          <StatTile value={d.experienceYears ? `${d.experienceYears} yrs` : '—'} label="Experience" />
          <StatTile value={d.reviewScore ? d.reviewScore.toFixed(1) : '—'} label="Rating" />
          <StatTile value={String(vehicles.length || d.vehicleCount || 0)} label={vehicles.length === 1 ? 'Vehicle' : 'Vehicles'} />
        </View>

        {paused ? (
          <View className="rounded-xl bg-warn-tint px-3.5 py-3">
            <Text className="font-heavy text-[13px] text-warn">{firstName(d.name)} is not taking new bookings right now.</Text>
          </View>
        ) : null}

        <Card>
          <CardTitle>{`About ${firstName(d.name)}`}</CardTitle>
          {d.description ? <About text={d.description} /> : null}
          {credentialGroups.map((g, i) => (
            <View key={g.section} className={i || d.description ? 'mt-3' : ''}>
              <Text className="font-xheavy text-[10.5px] uppercase tracking-[0.5px] text-muted-soft">{CREDENTIAL_TITLES[g.section]}</Text>
              <Text className="mt-1 font-semi text-[13.5px] leading-[20px] text-ink">{g.items.join(' · ')}</Text>
            </View>
          ))}
          <View className="my-3.5 h-px bg-hairline" />
          <View className="flex-row gap-3">
            <Fact label="Location" value={driverBase(d)} />
            <Fact label="Member since" value={formatDate(d.joinedAt) || '—'} />
          </View>
        </Card>

        {(d.badges ?? []).length ? (
          <>
            <SectionLabel>Every trip includes</SectionLabel>
            <Card>
              <Ticks items={d.badges ?? []} />
            </Card>
          </>
        ) : null}

        {vehicles.length ? (
          <>
            <SectionLabel>{`Vehicles (${vehicles.length})`}</SectionLabel>
            <View className="gap-2.5">
              {vehicles.map((v) => {
                const inChat = fromChat && chatVehicleId === v.id;
                return (
                  <Card
                    key={v.id}
                    pad={false}
                    onPress={() => router.push(`/vehicles/${v.id}`)}
                    className={`flex-row items-center gap-3 p-3 ${inChat ? 'border-[1.5px] border-brand' : ''}`}
                  >
                    {v.image ? (
                      <Image source={{ uri: v.image }} style={{ width: 64, height: 50, borderRadius: 11 }} contentFit="cover" transition={150} />
                    ) : (
                      <View className="h-[50px] w-16 rounded-[11px] bg-chip" />
                    )}
                    <View className="min-w-0 flex-1">
                      <View className="flex-row flex-wrap items-center gap-1.5">
                        <Text className="font-xheavy text-[14.5px] text-ink" numberOfLines={1}>
                          {v.model}
                          {v.year ? ` ${v.year}` : ''}
                        </Text>
                        {inChat ? (
                          <View className="rounded-md bg-brand-btn px-1.5 py-[3px]">
                            <Text className="font-xheavy text-[9.5px] uppercase tracking-[0.4px] text-white">In this chat</Text>
                          </View>
                        ) : null}
                      </View>
                      <Text className="mt-0.5 font-med text-[12.5px] text-muted">{v.seats ? `${v.seats} seats` : 'With driver'}</Text>
                    </View>
                    <View className="items-end">
                      <Text className="font-xheavy text-[15px] text-ink">{formatMoney(v.discountedPricePerDay || v.pricePerDay)}</Text>
                      <Text className="font-xheavy text-[9.5px] uppercase tracking-[0.4px] text-muted-soft">Per day</Text>
                    </View>
                  </Card>
                );
              })}
            </View>
          </>
        ) : null}

        <ReviewsSection
          reviews={list}
          loading={reviews.isLoading}
          emptyText={`No reviews yet. Travellers can review ${firstName(d.name)} after a trip booked here.`}
        />
      </Body>

      {fromChat ? (
        <Foot>
          <Btn title="Back to chat" big onPress={() => router.back()} />
        </Foot>
      ) : (
        <Foot row>
          <View className="flex-1">
            <Price value={driverRate(d)} big />
          </View>
          <Btn title="Message" variant="secondary" loading={message.busy} onPress={() => message.open(d.id, d.name)} disabled={paused} />
          <Btn title="Ask for quote" onPress={() => askForQuote({ id: d.id, name: d.name })} disabled={paused} />
        </Foot>
      )}
    </View>
  );
}
