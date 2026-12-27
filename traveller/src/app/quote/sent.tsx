import { View, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import { Btn, Stops } from '../../components/ui';
import { useQuoteDraft } from '../../lib/quoteDraft';
import { firstName, guestsLabel, shortRange } from '../../lib/trip';
import { colors, headerGradient } from '../../theme/colors';

export default function RequestSent() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { briefId, conversationId } = useLocalSearchParams<{ briefId?: string; conversationId?: string }>();
  const { draft } = useQuoteDraft();
  const direct = !briefId && conversationId;
  const stops = [draft.from, ...draft.places.filter((p) => p !== draft.from && p !== draft.to), draft.to];

  const steps = direct
    ? [
        { t: 'Your message is with them', s: `${firstName(draft.target?.name)} gets an alert straight away` },
        { t: 'They send a price', s: 'It shows up in your chat as an offer' },
        { t: 'Accept when you are happy', s: 'You pay your driver, not us' },
      ]
    : [
        { t: 'First offer', s: 'Usually within 30 minutes' },
        { t: 'Compare prices', s: 'Expect three to six offers within a day' },
        { t: 'Choose your driver', s: 'Chat first if you like. You pay them, not us.' },
      ];

  return (
    <LinearGradient
      colors={headerGradient as unknown as [string, string]}
      style={{ flex: 1, paddingTop: insets.top + 32, paddingBottom: insets.bottom + 20, paddingHorizontal: 26 }}
    >
      <StatusBar style="light" />
      <View className="h-[62px] w-[62px] items-center justify-center rounded-[19px] bg-white">
        <Check size={32} color={colors.deep} strokeWidth={3} />
      </View>
      <Text className="mt-4 font-xheavy text-[31px] text-white" style={{ letterSpacing: -0.8 }}>
        Request sent
      </Text>
      <Text className="mt-1.5 font-med text-[15px] leading-[22px] text-white">
        {direct ? `${firstName(draft.target?.name)} can see it now.` : 'Drivers free on your dates can see it now.'}
      </Text>

      <View className="mt-5 rounded-[20px] bg-white px-3 pb-[15px] pt-[17px]">
        <Stops stops={stops} />
        <View className="mt-3 flex-row justify-center gap-3.5">
          <Text className="font-semi text-[13px] text-ink-soft">{shortRange(draft.start, draft.end)}</Text>
          <Text className="font-semi text-[13px] text-ink-soft">{guestsLabel(draft.adults, draft.children)}</Text>
        </View>
      </View>

      <View className="mt-[22px] flex-1">
        {steps.map((step, i) => (
          <View key={step.t} className="flex-row gap-4 pb-[17px]">
            <View className="items-center" style={{ width: 18 }}>
              <View className="mt-[5px] h-2.5 w-2.5 rounded-full bg-white" />
              {i < steps.length - 1 ? <View className="mt-1 w-0.5 flex-1 bg-white/45" /> : null}
            </View>
            <View className="flex-1">
              <Text className="font-xheavy text-[14.5px] text-white">{step.t}</Text>
              <Text className="font-med text-[13.5px] text-white">{step.s}</Text>
            </View>
          </View>
        ))}
      </View>

      <Btn
        title={direct ? 'Open the chat' : 'See my requests'}
        variant="white"
        big
        onPress={() => (direct ? router.replace(`/chat/${conversationId}`) : router.replace('/quotes'))}
      />
      <Btn title="Keep browsing drivers" variant="textLight" className="mt-1.5" onPress={() => router.replace('/drivers')} />
    </LinearGradient>
  );
}
