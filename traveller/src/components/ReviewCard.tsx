import { View, Text } from 'react-native';
import { Star } from 'lucide-react-native';
import { Card } from './ui';
import { colors } from '../theme/colors';
import type { Review } from '../types';

export function ReviewCard({ review }: { review: Review }) {
  const comment = (review.comment || '').trim();
  return (
    <Card>
      <View className="flex-row gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} size={14} color={colors.star} fill={i < Math.round(review.rating) ? colors.star : 'none'} strokeWidth={1.6} />
        ))}
      </View>
      {review.title ? <Text className="mt-2 font-xheavy text-[14.5px] text-ink">{review.title}</Text> : null}
      <Text className="my-2 font-semi text-[14px] leading-[21px] text-ink-mid" numberOfLines={6}>
        {comment}
      </Text>
      <Text className="font-med text-[12.5px] text-muted">
        {[review.travelerName, review.vehicle?.model].filter(Boolean).join(', ')}
      </Text>
    </Card>
  );
}
