import React from 'react';
import { Text, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { OFFER_INCLUSIONS } from '../constants/offerInclusions';

/**
 * The six offer inclusions as a tick/cross list: green tick for what the driver
 * included, red cross and grey text for what they did not.
 *
 * Renders nothing when `inclusions` is not an array — offers sent before
 * inclusions existed carry no list, and six crosses would wrongly read as
 * "nothing included".
 */
export function OfferInclusionList({ inclusions, className = '' }: { inclusions?: string[] | null; className?: string }) {
  if (!Array.isArray(inclusions)) return null;
  return (
    <View className={`gap-1 ${className}`}>
      {OFFER_INCLUSIONS.map(({ key, label }) => {
        const included = inclusions.includes(key);
        return (
          <View key={key} className="flex-row items-start gap-1.5" accessibilityLabel={`${label}: ${included ? 'included' : 'not included'}`}>
            {included ? (
              <Check size={15} color="#059669" strokeWidth={3.5} style={{ marginTop: 1 }} />
            ) : (
              <X size={15} color="#f43f5e" strokeWidth={2.5} style={{ marginTop: 1 }} />
            )}
            <Text className={`flex-1 text-[12.5px] ${included ? 'font-heavy text-ink' : 'font-med text-muted-soft'}`}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}
