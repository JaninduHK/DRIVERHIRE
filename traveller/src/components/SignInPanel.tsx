import React from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Check, type LucideIcon } from 'lucide-react-native';
import { Btn, Card } from './ui';
import { colors } from '../theme/colors';

const PERKS = ['Free to join', 'No booking fee', 'No deposit'];

/**
 * Shown on tabs that need an account while the traveller is browsing as a guest.
 * Sign-up is the main action: most guests have no account yet.
 */
export function SignInPanel({ title, text, Icon, reason }: { title: string; text: string; Icon: LucideIcon; reason?: string }) {
  const router = useRouter();
  const params = reason ? { reason } : {};
  return (
    <Card className="items-center px-5 pb-5 pt-6">
      <View className="h-[60px] w-[60px] items-center justify-center rounded-[18px] bg-brand-tint">
        <Icon size={28} color={colors.deep} strokeWidth={1.9} />
      </View>
      <Text className="mt-3.5 text-center font-xheavy text-[18px] text-ink" style={{ letterSpacing: -0.3 }}>
        {title}
      </Text>
      <Text className="mt-1.5 text-center font-med text-[13.5px] leading-5 text-muted">{text}</Text>

      <View className="mt-3.5 flex-row flex-wrap justify-center gap-x-3 gap-y-1.5">
        {PERKS.map((p) => (
          <View key={p} className="flex-row items-center gap-1">
            <View className="h-4 w-4 items-center justify-center rounded-full bg-brand">
              <Check size={10} color="#fff" strokeWidth={3.2} />
            </View>
            <Text className="font-heavy text-[12px] text-ink-soft">{p}</Text>
          </View>
        ))}
      </View>

      <Btn title="Create a free account" big className="mt-5 self-stretch" onPress={() => router.push({ pathname: '/register', params })} />
      <Btn title="I already have an account" variant="secondary" big className="mt-2.5 self-stretch" onPress={() => router.push({ pathname: '/sign-in', params })} />
    </Card>
  );
}
