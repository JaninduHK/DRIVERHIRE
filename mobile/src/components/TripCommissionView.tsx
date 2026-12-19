import { useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, CheckCircle2, ChevronLeft, ChevronRight, Upload } from 'lucide-react-native';
import { Screen } from './Screen';
import { GradientHeader } from './GradientHeader';
import { BodySheet } from './BodySheet';
import { Card } from './Card';
import { Divider } from './Divider';
import { IconButton } from './IconButton';
import { Button } from './Button';
import { BankDetailsList } from './BankDetailsList';
import { Loading } from './states';
import { payTripCommissions } from '../api/driver';
import { useTripCommissions, qk } from '../hooks/queries';
import { appendImage, pickImage } from '../lib/media';
import { colors } from '../theme/colors';
import type { TripCommission } from '../types';

const money = (value?: number) => `$${(Number(value) || 0).toFixed(2)}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// The deadline is midnight in Sri Lanka, so the last day to pay is the moment before it.
const dueDay = (value: string) => {
  const d = new Date(new Date(value).getTime() - 1 + 5.5 * 60 * 60 * 1000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** Commission per trip: what is due, what is being checked, and paying with one slip. */
export function TripCommissionView({ onShowMonthly }: { onShowMonthly: (month?: string) => void }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const query = useTripCommissions();
  const data = query.data;
  // Everything due is ticked unless the driver unticks it: paying it all is the usual case.
  const [unticked, setUnticked] = useState<string[]>([]);

  const unpaid = data?.unpaid ?? [];
  const chosen = unpaid.filter((trip) => !unticked.includes(trip.id));
  const total = chosen.reduce((sum, trip) => sum + trip.totalDue, 0);
  const toggle = (id: string) =>
    setUnticked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const pay = useMutation({
    mutationFn: async () => {
      const uri = await pickImage({ crop: false });
      if (!uri) return null;
      const form = new FormData();
      form.append('tripIds', JSON.stringify(chosen.map((trip) => trip.id)));
      await appendImage(form, 'slip', uri);
      return payTripCommissions(form);
    },
    onSuccess: (response) => {
      if (!response) return;
      setUnticked([]);
      // A slip lifts the freeze, so the Home notice needs a refresh too.
      queryClient.invalidateQueries({ queryKey: qk.overview });
      Alert.alert('Slip uploaded', response.message || 'We will check it and confirm.');
    },
    onError: (err) => Alert.alert('Upload failed', err instanceof Error ? err.message : 'Try again.'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['earnings'] }),
  });

  const monthlyDue = data?.monthlyDue?.total ?? 0;

  return (
    <Screen>
      <GradientHeader
        eyebrow="COMMISSION DUE"
        pb={64}
        left={
          <IconButton onPress={() => router.back()}>
            <ChevronLeft size={18} color="#fff" strokeWidth={2} />
          </IconButton>
        }
      >
        <Text className="mt-1 font-xheavy text-[40px] text-white">{data ? money(data.totalDue) : '—'}</Text>
      </GradientHeader>

      <BodySheet overlap={44} onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
        {query.isLoading ? (
          <Loading label="Loading your commission…" />
        ) : !data ? (
          <Card className="items-center p-6">
            <Text className="text-center font-med text-[13px] text-muted">
              {query.error instanceof Error ? query.error.message : 'Unable to load your commission.'}
            </Text>
            <Button title="Try again" variant="secondary" className="mt-3" onPress={() => query.refetch()} />
          </Card>
        ) : (
          <View className="gap-4">
            <Section title="To pay" hint="Due by the end of the 3rd day after each trip ends.">
              {unpaid.length === 0 ? (
                <View className="flex-row items-center gap-2 px-4 py-5">
                  <CheckCircle2 size={17} color={colors.brand} strokeWidth={2} />
                  <Text className="flex-1 font-med text-[13px] text-muted">Nothing to pay. A trip shows here on its first day.</Text>
                </View>
              ) : (
                unpaid.map((trip, i) => {
                  const ticked = !unticked.includes(trip.id);
                  return (
                    <View key={trip.id}>
                      {i > 0 ? <Divider /> : null}
                      <Pressable
                        onPress={() => toggle(trip.id)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: ticked }}
                        className="flex-row items-start gap-3 px-4 py-3.5 active:bg-canvas"
                      >
                        <View className={`mt-0.5 h-[22px] w-[22px] items-center justify-center rounded-md border-[1.5px] ${ticked ? 'border-brand bg-brand' : 'border-line bg-white'}`}>
                          {ticked ? <Check size={14} color="#fff" strokeWidth={3} /> : null}
                        </View>
                        <View className="min-w-0 flex-1">
                          <TripHead trip={trip} />
                          <Text className={`mt-0.5 font-heavy text-[12.5px] ${trip.overdue ? 'text-[#e11d48]' : 'text-ink'}`}>
                            {trip.overdue ? `Overdue, was due ${dueDay(trip.dueAt)}` : `Due by ${dueDay(trip.dueAt)}`}
                          </Text>
                          {trip.lateFee + trip.lateInterest > 0 ? (
                            <Text className="mt-0.5 font-med text-[12px] text-[#9f1239]">
                              Commission {money(trip.amount)} + late fee {money(trip.lateFee)}
                              {trip.lateInterest > 0 ? ` + interest ${money(trip.lateInterest)}` : ''}
                            </Text>
                          ) : null}
                          {trip.rejectionNote ? (
                            <Text className="mt-1.5 rounded-lg bg-[#fff1f2] px-2.5 py-1.5 font-med text-[12px] text-[#9f1239]">
                              Slip not accepted: {trip.rejectionNote}
                            </Text>
                          ) : null}
                        </View>
                      </Pressable>
                    </View>
                  );
                })
              )}
            </Section>

            {unpaid.length > 0 ? (
              <Card className="p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-heavy text-[14px] text-ink">
                    {chosen.length} trip{chosen.length === 1 ? '' : 's'} selected
                  </Text>
                  <Text className="font-xheavy text-[20px] text-ink">{money(total)}</Text>
                </View>
                <Text className="mt-1 font-med text-[12px] text-muted-soft">
                  Transfer this total as one payment, then upload the slip. Tap a detail to copy it.
                </Text>
                <BankDetailsList bank={data.bankDetails} className="mt-3" />
                <Button
                  title={chosen.length ? 'Upload payment slip' : 'Choose a trip to pay for'}
                  variant="cta"
                  className="mt-4"
                  disabled={!chosen.length}
                  loading={pay.isPending}
                  leftIcon={<Upload size={16} color="#fff" strokeWidth={2} />}
                  onPress={() => pay.mutate()}
                />
              </Card>
            ) : null}

            <TripSection title="Being checked" hint="We received your slip. You don't need to do anything." trips={data.inReview} />
            <TripSection
              title="On hold"
              hint="These trips were cancelled after they started. Our team decides if any commission is owed. Don't pay for them yet."
              trips={data.held}
            />

            <Pressable
              onPress={() => onShowMonthly(data.monthlyDue?.month ?? undefined)}
              className={`flex-row items-center gap-3 rounded-[18px] px-4 py-3.5 active:opacity-80 ${monthlyDue > 0 ? 'bg-[#fdf0d8]' : 'bg-white'}`}
            >
              <View className="flex-1">
                <Text className={`font-heavy text-[13.5px] ${monthlyDue > 0 ? 'text-[#a86a15]' : 'text-ink'}`}>
                  {monthlyDue > 0 ? `You also owe ${money(monthlyDue)} monthly commission` : 'Monthly commission'}
                </Text>
                <Text className={`mt-0.5 font-med text-[12px] ${monthlyDue > 0 ? 'text-[#a86a15]' : 'text-muted-soft'}`}>
                  For trips that started before 1 January 2027
                </Text>
              </View>
              <ChevronRight size={18} color={monthlyDue > 0 ? colors.warn : colors.muted} strokeWidth={2} />
            </Pressable>

            <TripSection title="Paid" trips={data.paid} />

            <Text className="px-1 font-med text-[12px] leading-[18px] text-muted-soft">
              Commission is 8% of the trip price, less any promotional discount. If it isn&apos;t paid in time, your account is frozen and
              a late fee of 50% (minimum $5) is added.
            </Text>
          </View>
        )}
      </BodySheet>
    </Screen>
  );
}

function TripHead({ trip }: { trip: TripCommission }) {
  return (
    <>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 font-heavy text-[14px] text-ink" numberOfLines={1}>{trip.travellerName}</Text>
        <Text className="font-xheavy text-[14.5px] text-ink">{money(trip.totalDue)}</Text>
      </View>
      <Text className="font-med text-[12px] text-muted-soft">{trip.datesLabel} · Trip price {money(trip.gross)}</Text>
    </>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <View className="px-4 pb-3 pt-4">
        <Text className="font-xheavy text-[15px] text-ink">{title}</Text>
        {hint ? <Text className="mt-0.5 font-med text-[12px] leading-[17px] text-muted-soft">{hint}</Text> : null}
      </View>
      <Divider />
      {children}
    </Card>
  );
}

function TripSection({ title, hint, trips }: { title: string; hint?: string; trips: TripCommission[] }) {
  if (!trips.length) return null;
  return (
    <Section title={title} hint={hint}>
      {trips.map((trip, i) => (
        <View key={trip.id}>
          {i > 0 ? <Divider /> : null}
          <View className="px-4 py-3"><TripHead trip={trip} /></View>
        </View>
      ))}
    </Section>
  );
}
