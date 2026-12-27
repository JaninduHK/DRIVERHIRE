import { View } from 'react-native';

/** Two-step bar in the quote request header. */
export function Progress({ step }: { step: 1 | 2 }) {
  return (
    <View className="mt-[9px] flex-row gap-1.5">
      <View className="h-[5px] flex-1 rounded-full bg-white" />
      <View className={`h-[5px] flex-1 rounded-full ${step === 2 ? 'bg-white' : 'bg-white/35'}`} />
    </View>
  );
}
