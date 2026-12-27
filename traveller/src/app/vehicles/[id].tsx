import { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, Share, useWindowDimensions, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BadgeCheck, CalendarDays, ChevronLeft, ChevronRight, Heart, MessageSquare, Share2, Star, Users, Wallet } from 'lucide-react-native';
import { Card, Btn, Foot, SectionLabel, Loading, ErrorState, Header, Body, Stepper } from '../../components/ui';
import { Avatar } from '../../components/Avatar';
import { Ticks } from '../../components/Ticks';
import { DatePickerField } from '../../components/DatePickerField';
import { BookingRequestSheet, type BookingRequestTarget } from '../../components/BookingRequestSheet';
import { useDriver, useVehicle } from '../../hooks/queries';
import { useSaved } from '../../lib/saved';
import { useMessageDriver } from '../../hooks/useMessageDriver';
import { useRequireAuth } from '../../hooks/useRequireAuth';
import { checkAvailability, type AvailabilityQuote } from '../../api/trips';
import { VEHICLE_INCLUSIONS, vehicleRate } from '../../lib/catalog';
import { formatDate, formatMoney } from '../../lib/format';
import { licenseStyle } from '../../lib/license';
import { daysLabel, firstName } from '../../lib/trip';
import { colors } from '../../theme/colors';

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const isoDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

type Check =
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'free'; quote: AvailabilityQuote }
  | { state: 'error'; message: string };

function Tile({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <Card pad={false} className="flex-1 flex-row items-center gap-3 px-3 py-3">
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-brand-tint">{icon}</View>
      <View className="min-w-0 flex-1">
        <Text className="font-xheavy text-[15px] text-ink" numberOfLines={1}>
          {value}
        </Text>
        <Text className="font-xheavy text-[10.5px] uppercase tracking-[0.5px] text-muted-soft">{label}</Text>
      </View>
    </Card>
  );
}

function AboutText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  return (
    <View>
      <Text
        className="font-med text-[14px] leading-[21px] text-ink-mid"
        numberOfLines={open ? undefined : 5}
        onTextLayout={(e) => {
          if (!open && e.nativeEvent.lines.length >= 5) setLong(true);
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

export default function VehicleDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Some Android builds report 0 until the first layout; keep clear of the status bar.
  const topInset = Math.max(insets.top, 28);
  const { width } = useWindowDimensions();
  const { data: v, isLoading, isError, refetch } = useVehicle(String(id));
  const driverQuery = useDriver(v?.driver?.id ?? '');
  const { isSavedVehicle, toggleVehicle } = useSaved();
  const message = useMessageDriver();
  const requireAuth = useRequireAuth();

  const scrollRef = useRef<ScrollView>(null);
  const photosRef = useRef<ScrollView>(null);
  const tripY = useRef(0);
  const [page, setPage] = useState(0);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [travellers, setTravellers] = useState(2);
  const [check, setCheck] = useState<Check>({ state: 'idle' });
  const [booking, setBooking] = useState<BookingRequestTarget | null>(null);

  if (isLoading || isError || !v) {
    return (
      <View className="flex-1 bg-canvas">
        <Header back title="Vehicle" />
        <Body>{isLoading ? <Loading /> : <ErrorState onRetry={refetch} />}</Body>
      </View>
    );
  }

  const images = (v.images ?? []).filter(Boolean);
  const includes = VEHICLE_INCLUSIONS.filter(({ key }) => Boolean(v[key])).map(({ label }) => label);
  const driver = v.driver;
  const saved = isSavedVehicle(v.id);
  const paused = Boolean(driver?.notTakingBookings);
  const rate = vehicleRate(v);
  const discounted = Boolean(v.discountedPricePerDay && v.discountedPricePerDay < v.pricePerDay);
  const vehicleScore = v.reviewSummary?.averageRating ?? null;
  const vehicleCount = v.reviewSummary?.totalReviews ?? 0;
  const d = driverQuery.data?.driver;
  const driverScore = d?.reviewScore ?? null;
  const license = licenseStyle(driver?.licenseType);
  const town = driver?.location?.label || driver?.address || 'Sri Lanka';
  const memberSince = formatDate(driver?.createdAt ?? d?.joinedAt);
  const maxTravellers = Math.max(v.seats ?? 12, 1);

  const goTo = (i: number) => {
    // Wraps around, so both arrows always work.
    const next = (i + images.length) % images.length;
    photosRef.current?.scrollTo({ x: next * width, animated: true });
    setPage(next);
  };

  const resetCheck = () => setCheck({ state: 'idle' });

  const runCheck = async () => {
    if (!start || !end) {
      scrollRef.current?.scrollTo({ y: Math.max(tripY.current - 12, 0), animated: true });
      setCheck({ state: 'error', message: 'Pick your start and end dates.' });
      return;
    }
    if (end < start) return setCheck({ state: 'error', message: 'The end date must be on or after the start date.' });
    if (start < todayIso()) return setCheck({ state: 'error', message: 'The start date is in the past.' });
    setCheck({ state: 'checking' });
    try {
      const res = await checkAvailability(v.id, start, end);
      if (res.available && res.quote) setCheck({ state: 'free', quote: res.quote });
      else setCheck({ state: 'error', message: res.reason || 'Not available on these dates. Try other dates.' });
    } catch (e) {
      setCheck({ state: 'error', message: e instanceof Error ? e.message : 'Could not check right now. Please try again.' });
    }
  };

  const bookNow = () => {
    if (check.state !== 'free' || !driver) return;
    const quote = check.quote;
    requireAuth(
      () =>
        setBooking({
          vehicleId: v.id,
          vehicleModel: [v.model, v.year].filter(Boolean).join(' '),
          driverName: driver.name,
          driverPhoto: driver.profilePhoto,
          start,
          end,
          travellers,
          quote,
        }),
      `Sign in to book ${v.model}`
    );
  };

  const share = () => {
    const url = `https://carwithdriver.lk/vehicles/${v.id}`;
    Share.share({ message: `${v.model} with a driver in Sri Lanka: ${url}`, url }).catch(() => {});
  };

  const photoH = 250 + topInset;
  const roundBtn = 'h-11 w-11 items-center justify-center rounded-xl';
  const dark = { backgroundColor: 'rgba(15,31,45,0.72)' };
  const free = check.state === 'free' ? check.quote : null;
  const total = free ? (free.payableTotal ?? free.totalPrice) : null;

  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style="light" />
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Photos: swipe or use the arrows. */}
        <View style={{ height: photoH }} className="bg-ink">
          <ScrollView
            ref={photosRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {(images.length ? images : [null]).map((uri, i) => (
              <View key={i} style={{ width, height: photoH }}>
                {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} /> : null}
              </View>
            ))}
          </ScrollView>

          <View className="absolute left-4 right-4 flex-row items-center" style={{ top: topInset + 8 }}>
            <Pressable onPress={() => router.back()} accessibilityLabel="Back" className={roundBtn} style={dark}>
              <ChevronLeft size={20} color="#fff" strokeWidth={2.2} />
            </Pressable>
            <View className="flex-1" />
            <View className="flex-row gap-2">
              <Pressable onPress={() => toggleVehicle(v.id)} accessibilityLabel={saved ? 'Remove from saved' : 'Save vehicle'} className={roundBtn} style={dark}>
                <Heart size={19} color="#fff" fill={saved ? colors.danger : 'none'} strokeWidth={2} />
              </Pressable>
              <Pressable onPress={share} accessibilityLabel="Share vehicle" className={roundBtn} style={dark}>
                <Share2 size={18} color="#fff" strokeWidth={2.1} />
              </Pressable>
            </View>
          </View>

          {images.length > 1 ? (
            <>
              <Pressable
                onPress={() => goTo(page - 1)}
                accessibilityLabel="Previous photo"
                hitSlop={6}
                className="absolute left-3 h-10 w-10 items-center justify-center rounded-full"
                style={[{ top: photoH / 2 - 8 }, { backgroundColor: 'rgba(15,31,45,0.6)' }]}
              >
                <ChevronLeft size={20} color="#fff" strokeWidth={2.4} />
              </Pressable>
              <Pressable
                onPress={() => goTo(page + 1)}
                accessibilityLabel="Next photo"
                hitSlop={6}
                className="absolute right-3 h-10 w-10 items-center justify-center rounded-full"
                style={[{ top: photoH / 2 - 8 }, { backgroundColor: 'rgba(15,31,45,0.6)' }]}
              >
                <ChevronRight size={20} color="#fff" strokeWidth={2.4} />
              </Pressable>
              <View className="absolute bottom-9 left-0 right-0 flex-row justify-center gap-1.5" pointerEvents="none">
                {images.map((_, i) => (
                  <View key={i} className="h-[6px] rounded-full" style={{ width: i === page ? 18 : 6, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.55)' }} />
                ))}
              </View>
            </>
          ) : null}
        </View>

        <View className="-mt-5 gap-3 rounded-t-[26px] bg-canvas px-4 pb-6 pt-[18px]">
          <View>
            <Text className="font-xheavy text-[24px] text-ink" style={{ letterSpacing: -0.4 }}>
              {v.model}
            </Text>
            <View className="mt-1 flex-row items-center gap-1.5">
              {vehicleScore ? (
                <>
                  <Star size={14} color={colors.star} fill={colors.star} strokeWidth={1.6} />
                  <Text className="font-xheavy text-[13.5px] text-ink">{vehicleScore.toFixed(1)}</Text>
                  <Text className="font-med text-[13px] text-muted">({vehicleCount})</Text>
                  <Text className="font-med text-[13px] text-muted-soft">·</Text>
                </>
              ) : null}
              <Text className="font-med text-[13px] text-muted">{town}</Text>
            </View>
          </View>

          <View className="gap-2.5">
            <View className="flex-row gap-2.5">
              <Tile icon={<Users size={18} color={colors.brandInk} strokeWidth={2} />} value={v.seats ? String(v.seats) : '—'} label="Seats" />
              <Tile icon={<CalendarDays size={18} color={colors.brandInk} strokeWidth={2} />} value={v.year ? String(v.year) : '—'} label="Year" />
            </View>
            <View className="flex-row gap-2.5">
              <Tile icon={<Star size={18} color={colors.brandInk} strokeWidth={2} />} value={vehicleScore ? vehicleScore.toFixed(1) : 'New'} label="Rating" />
              <Tile icon={<Wallet size={18} color={colors.brandInk} strokeWidth={2} />} value="No deposit" label="Payment" />
            </View>
          </View>

          {/* Your trip: dates, travellers and the availability check. */}
          <View onLayout={(e) => (tripY.current = e.nativeEvent.layout.y)}>
            <Card>
              <View className="flex-row items-baseline gap-1.5">
                {discounted ? <Text className="font-heavy text-[15px] text-muted-soft line-through">{formatMoney(v.pricePerDay)}</Text> : null}
                <Text className="font-xheavy text-[24px] text-ink">{formatMoney(rate)}</Text>
                <Text className="font-med text-[13px] text-muted">/ day</Text>
              </View>
              <Text className="mb-3 mt-0.5 font-med text-[13px] text-muted">Your trip, with {driver ? firstName(driver.name) : 'your driver'} driving</Text>

              <View className="flex-row gap-2.5">
                <DatePickerField
                  label="START"
                  value={start}
                  minimumDate={new Date()}
                  onChange={(iso) => {
                    setStart(iso);
                    if (end && end < iso) setEnd(iso);
                    resetCheck();
                  }}
                  className="flex-1"
                />
                <DatePickerField
                  label="END"
                  value={end}
                  minimumDate={start ? isoDate(start) : new Date()}
                  onChange={(iso) => {
                    setEnd(iso);
                    resetCheck();
                  }}
                  className="flex-1"
                />
              </View>

              <View className="mt-3 rounded-[14px] border-[1.5px] border-[#e2e8ea] px-3 py-2">
                <Stepper label="Travellers" value={travellers} min={1} max={maxTravellers} onChange={setTravellers} hint={v.seats ? `Up to ${v.seats}` : undefined} />
              </View>

              {check.state === 'error' ? (
                <View className="mt-3 rounded-xl bg-[#fde8ec] px-3.5 py-3" accessibilityRole="alert">
                  <Text className="font-heavy text-[13px] leading-[19px] text-[#97162f]">{check.message}</Text>
                </View>
              ) : null}

              {free ? (
                <View className="mt-3 rounded-xl bg-brand-tint px-3.5 py-3">
                  <Text className="font-xheavy text-[14px] text-brand-ink">
                    Free for your {daysLabel(free.totalDays)}
                  </Text>
                  <View className="mt-1.5 flex-row items-center justify-between">
                    <Text className="font-semi text-[13px] text-brand-ink">
                      {formatMoney(free.discountedPricePerDay || free.pricePerDay)} × {free.totalDays}
                    </Text>
                    <Text className="font-xheavy text-[16px] text-brand-ink">{formatMoney(total)}</Text>
                  </View>
                  {free.paymentNote ? <Text className="mt-1.5 font-med text-[12.5px] leading-[18px] text-brand-ink">{free.paymentNote}</Text> : null}
                </View>
              ) : null}

              {free ? null : (
                <Pressable
                  onPress={runCheck}
                  disabled={check.state === 'checking' || paused}
                  className={`mt-3 h-12 flex-row items-center justify-center gap-2 rounded-[14px] bg-ink active:opacity-90 ${paused ? 'opacity-50' : ''}`}
                >
                  {check.state === 'checking' ? <ActivityIndicator color="#fff" size="small" /> : null}
                  <Text className="font-xheavy text-[14.5px] text-white">{check.state === 'checking' ? 'Checking…' : 'Check availability'}</Text>
                </Pressable>
              )}
            </Card>
          </View>

          {paused && driver ? (
            <View className="rounded-xl bg-warn-tint px-3.5 py-3">
              <Text className="font-heavy text-[13px] text-warn">{firstName(driver.name)} is not taking new bookings right now.</Text>
            </View>
          ) : null}

          {driver ? (
            <>
              <SectionLabel>Your driver</SectionLabel>
              <Card>
                <View className="flex-row items-center gap-3">
                  <Avatar name={driver.name} uri={driver.profilePhoto} size={52} rounded={15} />
                  <View className="min-w-0 flex-1">
                    <View className="flex-row items-center gap-1.5">
                      <Text className="flex-shrink font-xheavy text-[16px] text-ink" numberOfLines={1}>
                        {driver.name}
                      </Text>
                      {license ? <BadgeCheck size={16} color={license.icon} strokeWidth={2.3} /> : null}
                    </View>
                    <View className="mt-0.5 flex-row flex-wrap items-center gap-x-1.5">
                      {driverScore ? (
                        <>
                          <Star size={12} color={colors.star} fill={colors.star} strokeWidth={1.6} />
                          <Text className="font-semi text-[12.5px] text-muted">{driverScore.toFixed(1)} rating</Text>
                          <Text className="font-med text-[12.5px] text-muted-soft">·</Text>
                        </>
                      ) : null}
                      <Text className="font-semi text-[12.5px] text-muted">{memberSince ? `Member since ${memberSince}` : town}</Text>
                    </View>
                    {license ? (
                      <View className="mt-1.5 flex-row items-center gap-1 self-start rounded-full px-2 py-[3px]" style={{ backgroundColor: license.bg }}>
                        <license.Icon size={12} color={license.icon} strokeWidth={2.4} />
                        <Text className="font-heavy text-[11.5px]" style={{ color: license.fg }}>
                          {license.label}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
                <View className="mt-3.5 flex-row gap-2.5">
                  <Btn
                    title="Message"
                    variant="secondary"
                    flex
                    icon={<MessageSquare size={16} color={colors.ink} strokeWidth={2} />}
                    loading={message.busy}
                    disabled={paused}
                    onPress={() => message.open(driver.id, driver.name, v.id)}
                  />
                  <Btn title="View profile" flex onPress={() => router.push(`/drivers/${driver.id}`)} />
                </View>
              </Card>
            </>
          ) : null}

          {includes.length ? (
            <>
              <SectionLabel>The daily rate covers</SectionLabel>
              <Card>
                <Ticks items={includes} />
              </Card>
            </>
          ) : null}

          {v.description ? (
            <>
              <SectionLabel>About this vehicle</SectionLabel>
              <Card>
                <AboutText text={v.description} />
              </Card>
            </>
          ) : null}
        </View>
      </ScrollView>

      {driver ? (
        <Foot row>
          <View className="flex-1">
            <View className="flex-row items-baseline">
              <Text className="font-xheavy text-[20px] text-ink">{free && total ? formatMoney(total) : formatMoney(rate)}</Text>
              <Text className="font-med text-[12.5px] text-muted">{free ? ` for ${daysLabel(free.totalDays)}` : '/day'}</Text>
            </View>
            <Text className="font-med text-[12px] text-muted-soft">all-in, no booking fee</Text>
          </View>
          <Btn
            title={paused ? 'Not taking bookings' : free ? 'Book now' : 'Check availability'}
            flex
            disabled={paused || check.state === 'checking'}
            loading={check.state === 'checking'}
            onPress={free ? bookNow : runCheck}
          />
        </Foot>
      ) : null}

      <BookingRequestSheet
        target={booking}
        onClose={() => setBooking(null)}
        onBooked={(bookingId) => {
          setBooking(null);
          resetCheck();
          router.push(bookingId ? `/bookings/${bookingId}` : '/bookings');
        }}
      />
    </View>
  );
}
