import type { ComponentType } from 'react';
import { View, Text, Pressable, ScrollView, Modal, Linking } from 'react-native';
import { Image } from 'expo-image';
import { X, Calendar, MapPin, Plane, User2, Mail, Phone, Car, Star } from 'lucide-react-native';
import { resolveAssetUrl } from '../api/client';
import { formatDate, formatDateRange } from '../lib/format';
import { colors } from '../theme/colors';
import type { Booking } from '../types';

const statusChip = (status: string) => {
  if (status === 'confirmed') return { bg: 'bg-brand-tint', text: 'text-brand-dark' };
  if (status === 'pending') return { bg: 'bg-[#fdf0d8]', text: 'text-[#a86a15]' };
  return { bg: 'bg-[#eef1f0]', text: 'text-muted' };
};

/**
 * Full booking details as a bottom sheet. Accepts both the driver-bookings shape
 * (vehicle.model) and the chat-linked shape (vehicleModel); every field is optional.
 */
export function BookingDetailsSheet({
  booking,
  visible,
  onClose,
}: {
  booking: Booking | null;
  visible: boolean;
  onClose: () => void;
}) {
  if (!booking) return null;

  const traveler = booking.traveler || {};
  const name = traveler.fullName || traveler.name || booking.travelerName || 'Traveller';
  const vehicle = booking.vehicleModel || booking.vehicle?.model;
  const stored = (booking.status ?? 'pending').toLowerCase();
  // "completed" is never stored: a confirmed trip is done once its end date passes.
  const ended = Boolean(booking.endDate) && new Date(booking.endDate as string).getTime() < Date.now();
  const status = stored === 'confirmed' && ended ? 'completed' : stored;
  const start = booking.startPoint || booking.pickupLocation;
  const end = booking.endPoint || booking.dropoffLocation;
  const hasFlight = booking.flightNumber || booking.arrivalTime || booking.departureTime;
  const dates = formatDateRange(booking.startDate, booking.endDate);
  const chip = statusChip(status);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-black/40">
        <View className="max-h-[90%] rounded-t-[24px] bg-canvas px-[18px] pb-8 pt-4">
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="font-xheavy text-[17px] text-ink">Booking details</Text>
              {vehicle ? (
                <Text className="font-med text-[12.5px] text-muted-soft" numberOfLines={1}>
                  {vehicle}
                </Text>
              ) : null}
            </View>
            <View className="flex-row items-center gap-2">
              <View className={`rounded-md px-2 py-1 ${chip.bg}`}>
                <Text className={`font-xheavy text-[10.5px] uppercase ${chip.text}`}>{status}</Text>
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={8}
                className="h-9 w-9 items-center justify-center rounded-xl bg-hairline"
              >
                <X size={16} color={colors.ink} strokeWidth={2} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {booking.review ? (
              <Section title="Traveller review">
                <Review review={booking.review} />
              </Section>
            ) : null}

            <Section title="Traveller">
              <Row icon={User2} label="Name" value={name} />
              {traveler.email ? (
                <Row icon={Mail} label="Email" value={traveler.email} onPress={() => Linking.openURL(`mailto:${traveler.email}`)} />
              ) : null}
              {traveler.phoneNumber ? (
                <Row icon={Phone} label="Phone" value={traveler.phoneNumber} onPress={() => Linking.openURL(`tel:${traveler.phoneNumber}`)} />
              ) : null}
            </Section>

            <Section title="Trip">
              <Row icon={Calendar} label="Dates" value={dates || '—'} />
              {booking.totalDays ? (
                <Row icon={Calendar} label="Days" value={`${booking.totalDays} day${booking.totalDays === 1 ? '' : 's'}`} />
              ) : null}
              {vehicle ? <Row icon={Car} label="Vehicle" value={vehicle} /> : null}
            </Section>

            {start || end ? (
              <Section title="Pick-up & drop-off">
                {start ? <Row icon={MapPin} label="Start point" value={start} /> : null}
                {end ? <Row icon={MapPin} label="Drop-off point" value={end} /> : null}
              </Section>
            ) : null}

            {hasFlight ? (
              <Section title="Flight">
                {booking.flightNumber ? <Row icon={Plane} label="Flight number" value={booking.flightNumber} /> : null}
                {booking.arrivalTime ? <Row icon={Plane} label="Arrival time" value={booking.arrivalTime} /> : null}
                {booking.departureTime ? <Row icon={Plane} label="Departure time" value={booking.departureTime} /> : null}
              </Section>
            ) : null}

            {booking.specialRequests ? (
              <Section title="Notes & extras">
                <Text className="font-med text-[13px] leading-5 text-ink-soft">{booking.specialRequests}</Text>
              </Section>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function Review({ review }: { review: NonNullable<Booking['review']> }) {
  const images = (review.images ?? []).map(resolveAssetUrl).filter((url): url is string => Boolean(url));
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-0.5" accessible accessibilityLabel={`${review.rating} out of 5 stars`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={16} color={n <= review.rating ? colors.star : colors.line} fill={n <= review.rating ? colors.star : colors.line} />
          ))}
          <Text className="ml-1.5 font-xheavy text-[13.5px] text-ink">{review.rating.toFixed(1)}</Text>
        </View>
        {review.submittedAt ? <Text className="font-med text-[11.5px] text-muted-soft">{formatDate(review.submittedAt)}</Text> : null}
      </View>
      {review.title ? <Text className="font-heavy text-[13.5px] text-ink">{review.title}</Text> : null}
      {review.comment ? <Text className="font-med text-[13px] leading-5 text-ink-soft">{review.comment}</Text> : null}
      {images.length ? (
        <View className="flex-row flex-wrap gap-2">
          {images.map((url) => (
            <Pressable key={url} accessibilityRole="imagebutton" accessibilityLabel="Open review photo" onPress={() => Linking.openURL(url)}>
              <Image source={{ uri: url }} style={{ width: 64, height: 64, borderRadius: 12 }} contentFit="cover" />
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View className="mb-3">
      <Text className="mb-1.5 font-heavy text-[11px] uppercase tracking-wide text-muted-soft">{title}</Text>
      <View className="gap-2.5 rounded-2xl border border-line bg-white p-3.5">{children}</View>
    </View>
  );
}

function Row({
  icon: Icon,
  label,
  value,
  onPress,
}: {
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  label: string;
  value: string;
  onPress?: () => void;
}) {
  const content = (
    <View className="flex-row items-start gap-2.5">
      <View style={{ marginTop: 2 }}>
        <Icon size={16} color={colors.mutedSoft} strokeWidth={1.8} />
      </View>
      <View className="flex-1">
        <Text className="font-med text-[11px] text-muted-soft">{label}</Text>
        <Text className={`font-heavy text-[13.5px] ${onPress ? 'text-brand-dark underline' : 'text-ink'}`}>
          {value}
        </Text>
      </View>
    </View>
  );
  return onPress ? <Pressable onPress={onPress}>{content}</Pressable> : content;
}
