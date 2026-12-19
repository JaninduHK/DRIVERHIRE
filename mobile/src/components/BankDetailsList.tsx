import { useEffect, useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Check, Copy } from 'lucide-react-native';
import { Divider } from './Divider';
import { colors } from '../theme/colors';
import type { BankDetails } from '../types';

/** Our bank details for commission transfers. Tapping a row copies it. */
export function BankDetailsList({ bank, className }: { bank?: BankDetails; className?: string }) {
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const rows = (
    [
      ['Account name', bank?.accountName],
      ['Account number', bank?.accountNumber],
      ['Bank', bank?.bankName],
      ['Branch', bank?.branch],
      ['SWIFT / BIC', bank?.swiftCode],
      ['Reference', bank?.referenceNote],
    ] as [string, string | undefined][]
  ).filter((row): row is [string, string] => Boolean(row[1]));

  const copy = async (label: string, value: string) => {
    try {
      await Clipboard.setStringAsync(value);
      setCopied(label);
    } catch {
      Alert.alert('Could not copy', 'Please type it in by hand.');
    }
  };

  if (!rows.length) return null;
  return (
    <View className={`overflow-hidden rounded-2xl border border-line bg-white ${className ?? ''}`}>
      {rows.map(([label, value], i) => {
        const done = copied === label;
        return (
          <View key={label}>
            {i > 0 ? <Divider /> : null}
            <Pressable
              onPress={() => copy(label, value)}
              accessibilityRole="button"
              accessibilityLabel={`Copy ${label}: ${value}`}
              className="min-h-[48px] flex-row items-center gap-3 px-3.5 py-2.5 active:bg-canvas"
            >
              <View className="min-w-0 flex-1">
                <Text className="font-semi text-[11.5px] text-muted-soft">{label}</Text>
                <Text className="font-heavy text-[13.5px] leading-[19px] text-ink">{value}</Text>
              </View>
              <View className="flex-row items-center gap-1.5" accessibilityLiveRegion="polite">
                {done ? (
                  <Check size={15} color={colors.brand} strokeWidth={2.5} />
                ) : (
                  <Copy size={15} color={colors.brandDark} strokeWidth={2} />
                )}
                <Text className="font-heavy text-[12px] text-brand-dark">{done ? 'Copied' : 'Copy'}</Text>
              </View>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
