import { View, Text } from 'react-native';
import { CircleCheck } from 'lucide-react-native';
import { colors } from '../theme/colors';

/** One-column list of what is included, each with a green check. */
export function Ticks({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <View className="gap-3">
      {items.map((label) => (
        <View key={label} className="flex-row items-center gap-2.5">
          <CircleCheck size={19} color={colors.brand} strokeWidth={2.1} />
          <Text className="flex-1 font-semi text-[14px] leading-[19px] text-ink">{label}</Text>
        </View>
      ))}
    </View>
  );
}
