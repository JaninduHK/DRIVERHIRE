import { useEffect, useState } from 'react';
import { View, Text, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Header, Body, Card, Field, ChipBtn, Foot, Btn, ErrorBox, Stops, Note } from '../../components/ui';
import { ContactWarning } from '../../components/ContactWarning';
import { Progress } from '../../components/Progress';
import { useQuoteDraft, type DriverType } from '../../lib/quoteDraft';
import { useAuth } from '../../auth/AuthContext';
import { createBrief, startConversation } from '../../api/trips';
import { qk } from '../../hooks/queries';
import { getPref, setPref } from '../../lib/prefs';
import { PLACES_PREFIX, dayPlanLines, guestsLabel, shortRange, guestsLong } from '../../lib/trip';
import { colors } from '../../theme/colors';

const PLACES = ['Sigiriya', 'Kandy', 'Nuwara Eliya', 'Ella', 'Yala', 'Galle'];

const TYPES: { key: DriverType; label: string; sub: string; license: string | null }[] = [
  { key: 'any', label: 'No preference', sub: 'Every driver can quote, so you get the most offers', license: null },
  { key: 'tourist', label: 'Tourist drivers only', sub: 'SLTDA-licensed tourist drivers', license: 'Tourist Driver' },
  { key: 'guide', label: 'Chauffeur guides only', sub: 'They also guide you at the sites. Fewer offers.', license: 'Chauffeur Guide Lecturer' },
];

const buildMessage = (places: string[], note: string, dayPlan: string[]) => {
  const lines: string[] = [];
  if (places.length) lines.push(`${PLACES_PREFIX} ${places.join(', ')}.`);
  if (dayPlan.length) lines.push(dayPlan.join('\n'));
  if (note.trim()) lines.push(note.trim());
  return lines.join('\n') || 'Looking for a driver for this trip.';
};

export default function QuoteStep2() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { draft, update } = useQuoteDraft();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Country of residence is required by the server; remember it for next time.
  useEffect(() => {
    if (draft.country) return;
    if (user?.country) {
      update({ country: user.country });
      return;
    }
    getPref('country').then((c) => c && update({ country: c }));
  }, [draft.country, user?.country, update]);

  const togglePlace = (place: string) =>
    update({ places: draft.places.includes(place) ? draft.places.filter((p) => p !== place) : [...draft.places, place] });

  const send = async () => {
    if (!draft.country.trim()) return setError('Add your country of residence.');
    const message = buildMessage(draft.places, draft.note, dayPlanLines(draft.start, draft.end, (draft.dayPlans ?? {}), (draft.daysOff ?? [])));
    if (message.length > 2000) {
      return setError(
        `Your day plan and note are ${message.length - 2000} characters too long together. Shorten the note, or a few of the day lines.`
      );
    }
    setError(null);
    setBusy(true);
    try {
      setPref('country', draft.country.trim());
      const license = TYPES.find((t) => t.key === draft.driverType)?.license ?? null;
      let briefId: string | null = null;
      let conversationId: string | null = null;

      if (draft.target) {
        const intro = [
          `Hi ${draft.target.name.split(' ')[0]}, could you quote for this trip?`,
          `${draft.from} to ${draft.to}, ${shortRange(draft.start, draft.end)}, ${guestsLong(draft.adults, draft.children)}.`,
          message,
        ].join('\n');
        const res = await startConversation(draft.target.id, intro, draft.target.vehicleId);
        conversationId = res.conversation.id;
      }
      if (!draft.target || draft.alsoOthers) {
        const res = await createBrief({
          startDate: draft.start,
          endDate: draft.end,
          startLocation: draft.from.trim(),
          endLocation: draft.to.trim(),
          adults: draft.adults,
          children: draft.children,
          message,
          country: draft.country.trim(),
          requiredLicenseType: license,
        });
        briefId = res.brief.id;
      }
      queryClient.invalidateQueries({ queryKey: qk.briefs });
      queryClient.invalidateQueries({ queryKey: qk.conversations });
      router.replace({
        pathname: '/quote/sent',
        params: { ...(briefId ? { briefId } : {}), ...(conversationId ? { conversationId } : {}) },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your request. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const stops = [draft.from, ...draft.places.filter((p) => p !== draft.from && p !== draft.to), draft.to];

  return (
    <KeyboardAvoidingView className="flex-1 bg-canvas" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header back title="Plan your stops" right={<Text className="self-start pt-1.5 font-xheavy text-[12.5px] text-white">2 of 2</Text>}>
        <View className="pl-[55px]">
          <Progress step={2} />
        </View>
      </Header>
      <Body>
        <Card>
          <Stops stops={stops} />
          <View className="mt-3 flex-row justify-center gap-3.5">
            <Text className="font-semi text-[13px] text-ink-soft">{shortRange(draft.start, draft.end)}</Text>
            <Text className="font-semi text-[13px] text-ink-soft">{guestsLabel(draft.adults, draft.children)}</Text>
          </View>
        </Card>

        <Card>
          <Text className="font-xheavy text-[14.5px] text-ink">Places you want to see</Text>
          <View className="mt-[13px] flex-row flex-wrap gap-2">
            {PLACES.map((place) => (
              <ChipBtn key={place} label={place} small on={draft.places.includes(place)} onPress={() => togglePlace(place)} />
            ))}
          </View>
        </Card>

        <Card>
          <Text className="mb-1.5 font-xheavy text-[14.5px] text-ink">Who do you want driving?</Text>
          {TYPES.map((t) => {
            const on = draft.driverType === t.key;
            return (
              <Pressable
                key={t.key}
                onPress={() => update({ driverType: t.key })}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                className={`mt-2 flex-row items-start gap-[11px] rounded-[13px] border-[1.5px] px-[13px] py-[11px] ${on ? 'border-brand-deep bg-brand-soft' : 'border-line bg-white'}`}
              >
                <View
                  className="mt-px h-5 w-5 items-center justify-center rounded-full border-2"
                  style={{ borderColor: on ? colors.deep : colors.line }}
                >
                  {on ? <View className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.deep }} /> : null}
                </View>
                <View className="flex-1">
                  <Text className="font-xheavy text-[14px] text-ink">{t.label}</Text>
                  <Text className="font-med text-[12.5px] text-muted">{t.sub}</Text>
                </View>
              </Pressable>
            );
          })}
        </Card>

        <Card className="gap-[13px]">
          <Field
            label="Country of residence"
            value={draft.country}
            onChangeText={(country) => update({ country })}
            placeholder="e.g. Germany"
            autoCapitalize="words"
          />
          <View>
            <Field
              label="Anything else?"
              value={draft.note}
              onChangeText={(note) => update({ note })}
              placeholder="Flight times, hotels, kids' ages, extra luggage"
              multiline
              maxLength={1800}
            />
            <ContactWarning value={draft.note} />
            <Note left>Leave out phone numbers and emails. We share them once a booking is confirmed.</Note>
          </View>
        </Card>

        <ErrorBox message={error} />
      </Body>
      <Foot>
        <Btn title="Send request" big loading={busy} onPress={send} />
        <Note>Free to request. You pay the driver directly.</Note>
      </Foot>
    </KeyboardAvoidingView>
  );
}
