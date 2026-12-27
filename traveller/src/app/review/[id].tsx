import { useState } from 'react';
import { View, Text, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { ImagePlus, Star, X } from 'lucide-react-native';
import { Header, Body, Card, Field, Foot, Btn, ErrorBox, Note } from '../../components/ui';
import { useBookings, qk } from '../../hooks/queries';
import { submitReview } from '../../api/trips';
import { firstName } from '../../lib/trip';
import { colors } from '../../theme/colors';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export default function WriteReview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data } = useBookings();
  const booking = (data ?? []).find((b) => b.id === id);
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = firstName(booking?.driver?.name);

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 4 - photos.length,
      quality: 0.7,
    });
    if (!res.canceled) setPhotos((p) => [...p, ...res.assets].slice(0, 4));
  };

  const submit = async () => {
    if (!rating) return setError('Tap the stars to rate your trip.');
    if (comment.trim().length < 10) return setError('Please write a little more (at least 10 characters).');
    setError(null);
    setBusy(true);
    try {
      const form = new FormData();
      form.append('rating', String(rating));
      if (title.trim()) form.append('title', title.trim());
      form.append('comment', comment.trim());
      photos.forEach((p, i) => {
        form.append('images', {
          uri: p.uri,
          name: p.fileName || `review-${i + 1}.jpg`,
          type: p.mimeType || 'image/jpeg',
        } as unknown as Blob);
      });
      await submitReview(String(id), form);
      queryClient.invalidateQueries({ queryKey: qk.bookings });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send your review. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView className="flex-1 bg-canvas" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header back title={`How was your trip with ${first}?`} />
      <Body>
        <Card className="items-center">
          <View className="flex-row gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setRating(n)} hitSlop={4} accessibilityLabel={`${n} star${n === 1 ? '' : 's'}`}>
                <Star size={38} color={colors.star} fill={n <= rating ? colors.star : 'none'} strokeWidth={1.6} />
              </Pressable>
            ))}
          </View>
          <Text className="mt-2 font-heavy text-[13.5px] text-ink-soft">{LABELS[rating] || 'Tap to rate'}</Text>
        </Card>
        <Card className="gap-[13px]">
          <Field label="Title (optional)" value={title} onChangeText={setTitle} placeholder="e.g. Safe driving and great stops" maxLength={110} />
          <Field label="Your review" value={comment} onChangeText={setComment} placeholder={`What made the trip with ${first} good, or not?`} multiline maxLength={2000} />
        </Card>
        <Card>
          <Text className="mb-2.5 font-xheavy text-[14.5px] text-ink">Photos (optional)</Text>
          <View className="flex-row flex-wrap gap-2">
            {photos.map((p) => (
              <View key={p.uri}>
                <Image source={{ uri: p.uri }} style={{ width: 72, height: 72, borderRadius: 12 }} contentFit="cover" />
                <Pressable
                  onPress={() => setPhotos((list) => list.filter((x) => x.uri !== p.uri))}
                  accessibilityLabel="Remove photo"
                  className="absolute -right-1.5 -top-1.5 h-6 w-6 items-center justify-center rounded-full bg-ink"
                >
                  <X size={13} color="#fff" strokeWidth={2.6} />
                </Pressable>
              </View>
            ))}
            {photos.length < 4 ? (
              <Pressable
                onPress={pick}
                accessibilityLabel="Add photos"
                className="h-[72px] w-[72px] items-center justify-center rounded-xl border-[1.5px] border-dashed border-line bg-white"
              >
                <ImagePlus size={22} color={colors.muted} strokeWidth={1.8} />
              </Pressable>
            ) : null}
          </View>
        </Card>
        <ErrorBox message={error} />
        <Note left>Reviews are checked before they go live on carwithdriver.lk.</Note>
      </Body>
      <Foot>
        <Btn title="Send review" big loading={busy} onPress={submit} />
      </Foot>
    </KeyboardAvoidingView>
  );
}
