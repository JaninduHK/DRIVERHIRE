import { useState } from 'react';
import { View, Text, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { X } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Header, Body, Card, Field, ChipBtn, Stepper, Foot, Btn, ErrorBox, Dashes } from '../../components/ui';
import { Toggle } from '../../components/Toggle';
import { DatePickerField } from '../../components/DatePickerField';
import { useQuoteDraft } from '../../lib/quoteDraft';
import { addDays, dayLabel, daysLabel, firstName, isPast, tripDates, tripDays } from '../../lib/trip';
import { colors } from '../../theme/colors';
import { Progress } from '../../components/Progress';

const POPULAR = ['Kandy', 'Ella', 'Galle', 'Mirissa'];

const MIDDLE_HINTS = ['e.g. Sigiriya & Dambulla', 'e.g. Kandy temple', 'e.g. Train to Ella', 'e.g. Safari in Yala', 'e.g. Galle Fort', 'e.g. Beach day'];
const placeholderFor = (i: number, last: number) =>
  i === 0 ? 'e.g. Arrive, go to Negombo' : i === last ? 'e.g. Back to the airport' : MIDDLE_HINTS[(i - 1) % MIDDLE_HINTS.length];

/** One line per date of the trip, with ✕ to drop the day. */
function DayPlan() {
  const { draft, update } = useQuoteDraft();
  const dates = tripDates(draft.start, draft.end);
  if (!dates.length) return null;
  const last = dates.length - 1;

  const remove = (iso: string, i: number) => {
    // First or last day: the trip starts later or ends sooner. A middle day becomes a day off.
    if (dates.length > 1 && i === 0) return update({ start: addDays(draft.start, 1) });
    if (dates.length > 1 && i === last) return update({ end: addDays(draft.end, -1) });
    update({ daysOff: [...(draft.daysOff ?? []), iso] });
  };
  const restore = (iso: string) => update({ daysOff: (draft.daysOff ?? []).filter((d) => d !== iso) });

  return (
    <Card>
      <View className="flex-row items-baseline justify-between">
        <Text className="font-xheavy text-[14.5px] text-ink">Day by day</Text>
        <Text className="font-semi text-[12px] text-muted-soft">Optional</Text>
      </View>
      <Text className="mt-0.5 font-med text-[12.5px] leading-[18px] text-muted">
        A place or activity for each day helps drivers plan the route and the price.
      </Text>
      <View className="mt-3 gap-2.5">
        {dates.map((iso, i) => {
          const off = (draft.daysOff ?? []).includes(iso);
          return (
            <View key={iso} className="flex-row items-center gap-2.5">
              <View style={{ width: 74 }}>
                <Text className={`font-xheavy text-[11px] tracking-[0.6px] ${off ? 'text-muted-soft' : 'text-brand-deep'}`}>DAY {i + 1}</Text>
                <Text className={`font-semi text-[12px] ${off ? 'text-muted-soft' : 'text-ink-soft'}`} numberOfLines={1}>
                  {dayLabel(iso)}
                </Text>
              </View>
              {off ? (
                <View className="h-11 flex-1 flex-row items-center justify-between rounded-xl border-[1.5px] border-dashed border-line bg-canvas px-3">
                  <Text className="font-semi text-[13px] text-muted-soft">Day off · no driver</Text>
                  <Pressable onPress={() => restore(iso)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Add ${dayLabel(iso)} back`}>
                    <Text className="font-heavy text-[12.5px] text-brand-deep">Undo</Text>
                  </Pressable>
                </View>
              ) : (
                <TextInput
                  value={(draft.dayPlans ?? {})[iso] ?? ''}
                  onChangeText={(t) => update({ dayPlans: { ...(draft.dayPlans ?? {}), [iso]: t } })}
                  placeholder={placeholderFor(i, last)}
                  placeholderTextColor={colors.placeholder}
                  maxLength={80}
                  returnKeyType="next"
                  accessibilityLabel={`Day ${i + 1}, ${dayLabel(iso)}: place or activity`}
                  className="h-11 flex-1 rounded-xl border-[1.5px] border-line bg-white px-3 font-semi text-[14px] text-ink"
                  style={{ paddingVertical: 0, textAlignVertical: 'center' }}
                />
              )}
              {!off && dates.length > 1 ? (
                <Pressable
                  onPress={() => remove(iso, i)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={i === 0 || i === last ? `Remove ${dayLabel(iso)} from the trip` : `Make ${dayLabel(iso)} a day off`}
                  className="h-9 w-9 items-center justify-center rounded-full bg-chip active:opacity-70"
                >
                  <X size={16} color={colors.muted} strokeWidth={2.4} />
                </Pressable>
              ) : (
                <View style={{ width: dates.length > 1 ? 36 : 0 }} />
              )}
            </View>
          );
        })}
      </View>
      {dates.length > 1 ? (
        <Text className="mt-3 font-med text-[11.5px] leading-4 text-muted-soft">
          ✕ on the first or last day shortens the trip. On a day in between, it marks a day off.
        </Text>
      ) : null}
    </Card>
  );
}

export default function QuoteStep1() {
  const router = useRouter();
  const { draft, update } = useQuoteDraft();
  const [error, setError] = useState<string | null>(null);
  const dates = tripDates(draft.start, draft.end);
  const offCount = (draft.daysOff ?? []).filter((d) => dates.includes(d)).length;
  const days = tripDays(draft.start, draft.end) - offCount;

  const next = () => {
    if (!draft.from.trim() || !draft.to.trim()) return setError('Add where your trip starts and ends.');
    if (!draft.start || !draft.end) return setError('Pick your start and end dates.');
    if (isPast(draft.start)) return setError('The start date cannot be in the past.');
    if (draft.end < draft.start) return setError('The end date must be on or after the start date.');
    if (draft.adults < 1) return setError('At least one adult is needed.');
    setError(null);
    router.push('/quote/stops');
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <KeyboardAvoidingView className="flex-1 bg-canvas" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header
        back
        title="Where and when?"
        right={<Text className="self-start pt-1.5 font-xheavy text-[12.5px] text-white">1 of 2</Text>}
      >
        <View className="pl-[55px]">
          <Progress step={1} />
        </View>
      </Header>
      <Body>
        {draft.target ? (
          <Card className="flex-row items-center gap-3 px-4 py-3.5">
            <View className="flex-1">
              <Text className="font-xheavy text-[14.5px] text-ink">Asking {draft.target.name}</Text>
              <Text className="font-med text-[12.5px] text-muted">Also send to other drivers free on these dates</Text>
            </View>
            <Toggle value={draft.alsoOthers} onChange={(v) => update({ alsoOthers: v })} />
          </Card>
        ) : null}


        <Card>
          <Text className="mb-2.5 font-xheavy text-[14.5px] text-ink">When is your trip?</Text>
          <View className="flex-row gap-2.5">
            <DatePickerField
              className="flex-1"
              label="Start"
              value={draft.start}
              minimumDate={today}
              onChange={(start) => update({ start, end: draft.end < start ? start : draft.end })}
            />
            <DatePickerField
              className="flex-1"
              label="End"
              value={draft.end}
              minimumDate={draft.start ? new Date(`${draft.start}T00:00:00`) : today}
              onChange={(end) => update({ end })}
            />
          </View>
          {days ? (
            <View className="mt-[11px] self-start rounded-[9px] bg-brand-wash px-2.5 py-1.5">
              <Text className="font-heavy text-[13px] text-brand-ink">
                {daysLabel(days)} with your driver{offCount ? ` · ${offCount} day${offCount === 1 ? '' : 's'} off` : ''}
              </Text>
            </View>
          ) : null}
        </Card>

        <Card>
          <Text className="mb-1 font-xheavy text-[14.5px] text-ink">Where do you start and end?</Text>
          <View className="flex-row gap-3">
            <View className="items-center pb-[17px] pt-[39px]" style={{ width: 13 }}>
              <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 3, borderColor: colors.deep }} />
              <Dashes vertical color="#a9b9b1" />
              <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: colors.deep }} />
            </View>
            <View className="flex-1 gap-[13px]">
              <Field label="Pick-up" value={draft.from} onChangeText={(from) => update({ from })} placeholder="Airport, hotel or town" autoCapitalize="words" />
              <Field label="Drop-off" value={draft.to} onChangeText={(to) => update({ to })} placeholder="Where the trip ends" autoCapitalize="words" />
            </View>
          </View>
          <View className="mt-[13px] flex-row flex-wrap gap-2">
            {POPULAR.map((place) => (
              <ChipBtn key={place} label={place} small on={draft.to === place} onPress={() => update({ to: place })} />
            ))}
          </View>
        </Card>

        <DayPlan />

        <Card>
          <Stepper label="Adults" hint="Age 12 and over" value={draft.adults} min={1} max={40} onChange={(adults) => update({ adults })} />
          <View className="my-3 h-px bg-hairline" />
          <Stepper label="Children" hint="Under 12" value={draft.children} max={20} onChange={(children) => update({ children })} />
        </Card>

        <ErrorBox message={error} />
      </Body>
      <Foot>
        <Btn title="Next" big onPress={next} />
        {draft.target && !draft.alsoOthers ? (
          <Text className="mt-2 text-center font-med text-[12px] text-muted">Only {firstName(draft.target.name)} will see this request.</Text>
        ) : null}
      </Foot>
    </KeyboardAvoidingView>
  );
}
