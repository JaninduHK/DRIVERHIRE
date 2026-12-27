import { View, Text } from 'react-native';
import { TriangleAlert } from 'lucide-react-native';
import { detectContactDetails } from '../lib/contactWarning';

/** Tells the traveller, while typing, that contact details will be hidden. */
export function ContactWarning({ value }: { value: string }) {
  const found = detectContactDetails(value);
  if (!found.length) return null;
  return (
    <View className="mt-2 flex-row gap-2 rounded-xl border border-[#f0dcae] bg-[#fdf7e8] px-3 py-2">
      <TriangleAlert size={14} color="#a86a15" strokeWidth={2.2} style={{ marginTop: 2 }} />
      <Text className="flex-1 font-semi text-[11.5px] leading-[17px] text-[#7a5410]">
        Phone numbers, emails and links are hidden automatically. Your driver gets your contact details once the booking is confirmed.
      </Text>
    </View>
  );
}
