import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Check, ChevronDown, Star } from 'lucide-react-native';
import { Card, SectionLabel, Sheet } from './ui';
import { formatDate } from '../lib/format';
import { colors } from '../theme/colors';
import type { Review } from '../types';

const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'highest', label: 'Highest rated' },
  { key: 'lowest', label: 'Lowest rated' },
] as const;
type SortKey = (typeof SORTS)[number]['key'];

const PAGE = 5;
const stars = (r: Review) => Math.min(Math.max(Math.round(Number(r.rating) || 0), 1), 5);
const dateOf = (r: Review) => new Date(r.publishedAt || r.createdAt || 0).getTime();

function Chip({ on, label, onPress, trailing }: { on: boolean; label: string; onPress: () => void; trailing?: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      className={`h-[34px] flex-row items-center gap-1 rounded-full px-3 ${on ? 'bg-brand-btn' : 'border-[1.5px] border-[#e2e8ea] bg-white active:bg-chip'}`}
    >
      <Text className={`font-heavy text-[12.5px] ${on ? 'text-white' : 'text-ink-soft'}`}>{label}</Text>
      {trailing}
    </Pressable>
  );
}

function ReviewRow({ review, first }: { review: Review; first: boolean }) {
  const comment = (review.comment || '').trim();
  const images = (review.images ?? []).filter(Boolean).slice(0, 3);
  return (
    <View className="py-3.5" style={first ? undefined : { borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <View className="flex-row items-center justify-between">
        <View className="flex-row gap-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} size={13} color={colors.star} fill={i < stars(review) ? colors.star : 'none'} strokeWidth={1.6} />
          ))}
        </View>
        <Text className="font-med text-[12px] text-muted-soft">{formatDate(review.publishedAt || review.createdAt)}</Text>
      </View>
      {review.title ? <Text className="mt-1.5 font-xheavy text-[14px] text-ink">{review.title}</Text> : null}
      {comment ? (
        <Text className="mt-1 font-med text-[13.5px] leading-[20px] text-ink-mid" numberOfLines={6}>
          {comment}
        </Text>
      ) : null}
      {images.length ? (
        <View className="mt-2.5 flex-row gap-2">
          {images.map((uri) => (
            <Image key={uri} source={{ uri }} style={{ width: 64, height: 64, borderRadius: 10 }} contentFit="cover" transition={150} />
          ))}
        </View>
      ) : null}
      <Text className="mt-2 font-semi text-[12.5px] text-muted">{[review.travelerName, review.vehicle?.model].filter(Boolean).join(' · ')}</Text>
    </View>
  );
}

/** Rating summary (score, 5→1 bars), star filters, sort and the review list. */
export function ReviewsSection({
  reviews,
  loading = false,
  emptyText = 'No reviews yet.',
  label = 'Reviews',
}: {
  reviews: Review[];
  loading?: boolean;
  emptyText?: string;
  label?: string;
}) {
  const [filter, setFilter] = useState<number | null>(null);
  const [sort, setSort] = useState<SortKey>('newest');
  const [sortOpen, setSortOpen] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const counts = useMemo(() => {
    const c = [0, 0, 0, 0, 0];
    for (const r of reviews) c[stars(r) - 1] += 1;
    return c;
  }, [reviews]);
  const total = reviews.length;
  const average = total ? reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / total : 0;
  const maxCount = Math.max(...counts, 1);

  const list = useMemo(() => {
    const out = reviews.filter((r) => (filter ? stars(r) === filter : true));
    if (sort === 'newest') out.sort((a, b) => dateOf(b) - dateOf(a));
    if (sort === 'highest') out.sort((a, b) => b.rating - a.rating || dateOf(b) - dateOf(a));
    if (sort === 'lowest') out.sort((a, b) => a.rating - b.rating || dateOf(b) - dateOf(a));
    return out;
  }, [reviews, filter, sort]);

  const pick = (stars: number | null) => {
    setFilter(stars);
    setShown(PAGE);
  };

  return (
    <>
      <SectionLabel>{label}</SectionLabel>
      <Card>
        {loading ? (
          <Text className="font-med text-[13.5px] text-muted">Loading reviews…</Text>
        ) : !total ? (
          <Text className="font-med text-[13.5px] leading-[20px] text-muted">{emptyText}</Text>
        ) : (
          <>
            <View className="flex-row items-center gap-5">
              <View className="items-start">
                <Text className="font-xheavy text-[40px] leading-[46px] text-ink" style={{ letterSpacing: -1 }}>
                  {average.toFixed(1)}
                </Text>
                <Text className="font-med text-[12.5px] text-muted">
                  {total} review{total === 1 ? '' : 's'}
                </Text>
              </View>
              <View className="flex-1 gap-[5px]" accessible accessibilityLabel={counts.map((n, i) => `${i + 1} stars: ${n}`).reverse().join(', ')}>
                {[5, 4, 3, 2, 1].map((s) => (
                  <View key={s} className="flex-row items-center gap-2">
                    <Text className="w-2.5 font-heavy text-[11px] text-muted-soft">{s}</Text>
                    <View className="h-[6px] flex-1 overflow-hidden rounded-full bg-hairline">
                      <View className="h-full rounded-full bg-brand" style={{ width: `${(counts[s - 1] / maxCount) * 100}%` }} />
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View className="mt-4 flex-row flex-wrap gap-2">
              <Chip on={filter === null} label={`All ${total}`} onPress={() => pick(null)} />
              {[5, 4, 3, 2, 1].map((s) => (
                <Chip key={s} on={filter === s} label={`${s}★ ${counts[s - 1]}`} onPress={() => pick(filter === s ? null : s)} />
              ))}
              <Chip
                on={false}
                label={SORTS.find((o) => o.key === sort)!.label}
                onPress={() => setSortOpen(true)}
                trailing={<ChevronDown size={14} color={colors.mutedSoft} strokeWidth={2.4} />}
              />
            </View>

            <View className="mt-3" style={{ borderTopWidth: 1, borderTopColor: colors.hairline }}>
              {list.length ? (
                list.slice(0, shown).map((r, i) => <ReviewRow key={r.id} review={r} first={i === 0} />)
              ) : (
                <Text className="py-4 font-med text-[13.5px] text-muted">No {filter}★ reviews yet.</Text>
              )}
            </View>

            {list.length > shown ? (
              <Pressable
                onPress={() => setShown((n) => n + 10)}
                className="mt-1 h-11 items-center justify-center rounded-xl border-[1.5px] border-[#e2e8ea] active:bg-chip"
              >
                <Text className="font-heavy text-[13.5px] text-ink">Show more reviews ({list.length - shown})</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </Card>

      <Sheet visible={sortOpen} onClose={() => setSortOpen(false)}>
        <Text className="mb-1 font-xheavy text-[18px] text-ink">Sort reviews</Text>
        {SORTS.map((o, i) => {
          const on = o.key === sort;
          return (
            <Pressable
              key={o.key}
              onPress={() => {
                setSort(o.key);
                setShown(PAGE);
                setSortOpen(false);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              className="flex-row items-center justify-between py-[14px]"
              style={i < SORTS.length - 1 ? { borderBottomWidth: 1, borderBottomColor: colors.hairline } : undefined}
            >
              <Text className={`text-[14.5px] ${on ? 'font-heavy text-ink' : 'font-semi text-ink-soft'}`}>{o.label}</Text>
              {on ? (
                <View className="h-[22px] w-[22px] items-center justify-center rounded-full bg-brand-btn">
                  <Check size={13} color="#fff" strokeWidth={3} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </Sheet>
    </>
  );
}
