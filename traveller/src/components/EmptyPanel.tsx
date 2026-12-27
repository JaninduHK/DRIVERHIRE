import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { Card } from './ui';
import { colors } from '../theme/colors';

/**
 * Empty state with a next step: icon, title, short text, optional numbered steps,
 * one full-width action and a small note. Same look as SignInPanel.
 */
export function EmptyPanel({
  Icon,
  title,
  text,
  steps,
  action,
  onAction,
  note,
}: {
  Icon: LucideIcon;
  title: string;
  text?: string;
  steps?: string[];
  action: string;
  onAction: () => void;
  note?: string;
}) {
  return (
    <Card className="px-5 pb-5 pt-6">
      <View className="items-center">
        <View className="h-[60px] w-[60px] items-center justify-center rounded-[18px] bg-brand-tint">
          <Icon size={28} color={colors.deep} strokeWidth={1.9} />
        </View>
        <Text className="mt-3.5 text-center font-xheavy text-[18px] text-ink" style={{ letterSpacing: -0.3 }}>
          {title}
        </Text>
        {text ? <Text className="mt-1.5 text-center font-med text-[13.5px] leading-5 text-muted">{text}</Text> : null}
      </View>

      {steps?.length ? (
        <View className="mt-4 gap-2.5 rounded-[14px] bg-canvas px-3.5 py-3.5">
          {steps.map((step, i) => (
            <View key={step} className="flex-row items-center gap-3">
              <View className="h-7 w-7 items-center justify-center rounded-full bg-brand-tint">
                <Text className="font-xheavy text-[13px] text-brand-deep">{i + 1}</Text>
              </View>
              <Text className="flex-1 font-semi text-[13.5px] leading-[19px] text-ink">{step}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <Pressable
        onPress={onAction}
        accessibilityRole="button"
        className="mt-[18px] min-h-[50px] flex-row items-center justify-center gap-2 rounded-[14px] bg-brand-btn px-5 active:bg-brand-press"
      >
        <Text className="font-xheavy text-[15.5px] text-white">{action}</Text>
        <ArrowRight size={18} color="#fff" strokeWidth={2.4} />
      </Pressable>
      {note ? <Text className="mt-2.5 text-center font-med text-[12px] text-muted-soft">{note}</Text> : null}
    </Card>
  );
}
