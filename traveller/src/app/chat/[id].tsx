import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Keyboard, Platform, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { CalendarCheck, CheckCheck, ChevronLeft, ChevronRight, Clock, Send } from 'lucide-react-native';
import { Avatar } from '../../components/Avatar';
import { ContactWarning } from '../../components/ContactWarning';
import { OfferInclusionList } from '../../components/OfferInclusions';
import { OfferAssurances } from '../../components/OfferAssurances';
import { AcceptSheet, DeclineSheet, offerVehicleId, type AcceptTarget } from '../../components/OfferSheets';
import { Btn, ChipBtn, HeaderButton, HeaderIcon, Loading, SuccessBox, Tag } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { useConversations, useMessages, qk } from '../../hooks/queries';
import { sendMessage } from '../../api/trips';
import { messageTime } from '../../lib/format';
import { offerExpiryNotice, offerExpiryColors } from '../../lib/offerExpiry';
import { driverTag } from '../../lib/catalog';
import { firstName, guestsLong, shortRange, tripDays } from '../../lib/trip';
import { colors } from '../../theme/colors';
import type { ChatMessage, Offer } from '../../types';

const QUICK = ['Is this price final?', 'Can you meet us at the airport?', 'Do you have a bigger car?', 'What is not included?'];

const senderId = (m: ChatMessage) => (typeof m.sender === 'string' ? m.sender : m.sender?.id || m.sender?._id);

const vehicleOf = (offer: Offer) => (offer.vehicle && typeof offer.vehicle === 'object' ? offer.vehicle : null);

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = String(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const scrollRef = useRef<ScrollView>(null);

  const { data: conversations } = useConversations();
  const conversation = useMemo(() => (conversations ?? []).find((c) => c.id === conversationId), [conversations, conversationId]);
  const { data, isLoading } = useMessages(conversationId);
  const messages = data?.messages ?? [];
  const booking = data?.booking ?? null;
  const driver = conversation?.participants?.driver;
  const driverName = driver?.name ?? 'Driver';

  const [text, setText] = useState('');
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [accept, setAccept] = useState<AcceptTarget | null>(null);
  const [decline, setDecline] = useState<string | null>(null);

  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardUp(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Opening the thread marks it read on the server; refresh the badges.
  useEffect(() => {
    if (data) queryClient.invalidateQueries({ queryKey: qk.conversations });
  }, [data?.messages?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    return () => clearTimeout(t);
  }, [messages.length]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: qk.messages(conversationId) });
    queryClient.invalidateQueries({ queryKey: qk.conversations });
  };

  const send = useMutation({
    mutationFn: (body: string) => sendMessage(conversationId, body),
    onSuccess: () => {
      setText('');
      invalidate();
    },
    onError: (err) => Alert.alert('Not sent', err instanceof Error ? err.message : 'Please try again.'),
  });

  const isMine = (m: ChatMessage) => (user?.id && senderId(m) === user.id) || m.senderRole === 'guest';
  const briefMsg = messages.find((m) => m.type === 'brief' && m.briefRequest)?.briefRequest;
  const iHaveWritten = messages.some((m) => m.type === 'text' && isMine(m));
  const latestOffer = [...messages].reverse().find((m) => m.type === 'offer' && m.offer);
  const hasAccepted = messages.some((m) => m.offer?.status === 'accepted');

  const openAccept = (m: ChatMessage) => {
    const o = m.offer!;
    const vehicleId = offerVehicleId(o);
    if (!vehicleId) return;
    setAccept({
      offerId: m.id,
      vehicleId,
      driverName,
      driverPhoto: driver?.profilePhoto,
      vehicleModel: vehicleOf(o)?.model,
      offer: o,
      trip: briefMsg
        ? { from: briefMsg.startLocation, to: briefMsg.endLocation, adults: briefMsg.adults, children: briefMsg.children }
        : undefined,
    });
  };

  // Context bar under the header: the booking, else the latest live offer.
  let ctx: { label: string; go: string; onPress: () => void } | null = null;
  if (booking && ['confirmed', 'pending'].includes(String(booking.status))) {
    ctx = {
      label: `${booking.status === 'confirmed' ? 'Booked' : 'Booking requested'}: ${shortRange(booking.startDate, booking.endDate)}`,
      go: 'View',
      onPress: () => router.push(`/bookings/${booking.id}`),
    };
  } else if (latestOffer?.offer?.status === 'pending' && latestOffer.offer.brief) {
    ctx = {
      label: `Offer $${Math.round(latestOffer.offer.totalPrice ?? 0)}, ${shortRange(latestOffer.offer.startDate, latestOffer.offer.endDate)}`,
      go: 'Compare',
      onPress: () => router.push(`/offers/${latestOffer.offer!.brief}`),
    };
  }

  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style="light" />
      <View className="flex-row items-center gap-2.5 bg-[#0a6b3a] px-4 pb-3.5" style={{ paddingTop: insets.top + 6 }}>
        <HeaderIcon label="Back" onPress={() => router.back()} icon={<ChevronLeft size={20} color="#fff" strokeWidth={2.2} />} />
        <Avatar name={driverName} uri={driver?.profilePhoto} size={42} rounded={13} />
        <View className="min-w-0 flex-1">
          <Text className="font-xheavy text-[15.5px] text-white" numberOfLines={1}>
            {driverName}
          </Text>
          <Text className="font-med text-[12px] text-white/90" numberOfLines={1}>
            {driver ? driverTag(driver) : ''}
          </Text>
        </View>
        {driver ? <HeaderButton title="Profile" onPress={() => router.push(`/driver-profile/${driver.id}${conversation?.vehicle?.id ? `?vehicleId=${conversation.vehicle.id}` : ''}`)} /> : null}
      </View>

      {ctx ? (
        <Pressable onPress={ctx.onPress} className="min-h-[48px] flex-row items-center gap-2 border-b border-[#dbe6e0] bg-[#eaf6ef] px-4 active:opacity-80">
          <CalendarCheck size={16} color={colors.brandInk} strokeWidth={2} />
          <Text className="flex-1 font-xheavy text-[13px] text-ink" numberOfLines={1}>
            {ctx.label}
          </Text>
          <Text className="font-heavy text-[13px] text-brand-ink">{ctx.go}</Text>
          <ChevronRight size={15} color={colors.brandInk} strokeWidth={2.2} />
        </Pressable>
      ) : null}

      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        {isLoading ? (
          <Loading />
        ) : (
          <ScrollView ref={scrollRef} className="flex-1" contentContainerStyle={{ padding: 16, gap: 10 }} showsVerticalScrollIndicator={false}>
            <Text className="self-center text-center font-med text-[12px] text-muted">Phone numbers are shared once a booking is confirmed</Text>
            {messages.map((m) => {
              const mine = Boolean(isMine(m));
              return (
                <View key={m.id} className={mine ? 'items-end' : 'items-start'}>
                  {m.type === 'offer' && m.offer ? (
                    <OfferBubble
                      message={m}
                      driverName={driverName}
                      blocked={hasAccepted && m.offer.status !== 'accepted'}
                      onAccept={() => openAccept(m)}
                      onDecline={() => setDecline(m.id)}
                      onBooking={() => (booking ? router.push(`/bookings/${booking.id}`) : router.push('/bookings'))}
                    />
                  ) : m.type === 'brief' && m.briefRequest ? (
                    <BriefBubble message={m} />
                  ) : (
                    <View
                      className={`max-w-[78%] px-[13px] py-2.5 ${mine ? 'rounded-[14px] rounded-br-[4px] bg-brand-deep' : 'rounded-[14px] rounded-bl-[4px] bg-white'}`}
                      style={!mine ? { shadowColor: '#0f1f2d', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1 } : undefined}
                    >
                      <Text className={`font-med text-[14px] leading-5 ${mine ? 'text-white' : 'text-ink'}`}>{m.body}</Text>
                    </View>
                  )}
                  <View className="mt-1 flex-row items-center gap-1 px-1">
                    <Text className="font-med text-[10.5px] text-muted-soft">{messageTime(m.createdAt)}</Text>
                    {mine && m.type !== 'brief' ? (
                      <CheckCheck size={13} strokeWidth={2.6} color={m.readByRecipient ? colors.brand : colors.mutedSoft} />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        )}

        {!iHaveWritten && !isLoading ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="flex-grow-0 border-t border-[#e3e9e7] bg-white"
            contentContainerStyle={{ gap: 8, paddingHorizontal: 14, paddingVertical: 8 }}
            keyboardShouldPersistTaps="handled"
          >
            {QUICK.map((q) => (
              <ChipBtn key={q} label={q} small onPress={() => setText(q)} />
            ))}
          </ScrollView>
        ) : null}

        <View
          className={`bg-white px-3.5 pt-[11px] ${iHaveWritten ? 'border-t border-[#e3e9e7]' : ''}`}
          style={{ paddingBottom: keyboardUp ? 10 : Math.max(insets.bottom, 12) + 8 }}
        >
          {text ? <View className="mb-2"><ContactWarning value={text} /></View> : null}
          <View className="flex-row items-end gap-[9px]">
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={`Message ${firstName(driverName)}`}
              placeholderTextColor={colors.placeholder}
              multiline
              blurOnSubmit={false}
              textAlignVertical="center"
              accessibilityLabel="Message"
              className="max-h-[120px] min-h-[46px] flex-1 rounded-xl border-[1.5px] border-line px-[13px] py-2.5 font-med text-[14.5px] text-ink"
            />
            <Pressable
              onPress={() => text.trim() && send.mutate(text.trim())}
              disabled={!text.trim() || send.isPending}
              accessibilityLabel="Send"
              className={`h-[46px] w-[46px] items-center justify-center rounded-xl bg-brand-btn ${!text.trim() ? 'opacity-50' : ''}`}
            >
              <Send size={18} color="#fff" />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <AcceptSheet
        target={accept}
        onClose={() => setAccept(null)}
        onBooked={(bookingId) => {
          setAccept(null);
          invalidate();
          if (bookingId) router.push(`/bookings/${bookingId}`);
        }}
      />
      <DeclineSheet
        offerId={decline}
        driverName={driverName}
        onClose={() => setDecline(null)}
        onDone={() => {
          setDecline(null);
          invalidate();
        }}
      />
    </View>
  );
}

function OfferBubble({
  message,
  driverName,
  blocked,
  onAccept,
  onDecline,
  onBooking,
}: {
  message: ChatMessage;
  driverName: string;
  blocked: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onBooking: () => void;
}) {
  const o = message.offer!;
  const vehicle = vehicleOf(o);
  const img = vehicle?.images?.[0];
  const expiry = offerExpiryNotice(o);
  const days = tripDays(o.startDate, o.endDate);
  const open = o.status === 'pending' && expiry?.tone !== 'expired' && !blocked;
  const note = (message.body || '').split('\n\nNotes: ')[1];

  return (
    <View className="w-[88%] self-start overflow-hidden rounded-2xl border-[1.5px] border-[#b7dfc8] bg-white">
      {img ? <Image source={{ uri: img }} style={{ width: '100%', height: 100 }} contentFit="cover" /> : null}
      <View className="px-3.5 pb-3.5 pt-[13px]">
        <View className="mb-2 flex-row items-center justify-between">
          <Tag label={o.status === 'accepted' ? 'Booked' : o.status === 'declined' ? 'Declined' : 'Offer'} tone={o.status === 'declined' ? 'neutral' : 'green'} />
          <Text className="font-xheavy text-[21px] text-ink">${Math.round(o.totalPrice ?? 0)}</Text>
        </View>
        <Text className="font-xheavy text-[14px] text-ink">
          {[vehicle?.model, shortRange(o.startDate, o.endDate)].filter(Boolean).join(', ')}
        </Text>
        <Text className="mt-[3px] font-med text-[12.5px] leading-[18px] text-muted">
          {[
            days > 1 ? `${days} days` : null,
            o.totalKms ? `${o.totalKms} km included` : null,
            o.pricePerExtraKm ? `then $${o.pricePerExtraKm.toFixed(2)} per km` : null,
          ]
            .filter(Boolean)
            .join(', ')}
        </Text>
        <OfferInclusionList inclusions={o.inclusions} className="mt-2" />
        <OfferAssurances startDate={o.startDate} endDate={o.endDate} assurances={o.assurances} className="mt-2.5" />
        {note ? <Text className="mt-2 font-med text-[12.5px] leading-[18px] text-ink-soft">{note}</Text> : null}
        {expiry && o.status === 'pending' ? (
          <View className="mt-2 flex-row items-center gap-1 self-start rounded-lg px-2 py-1" style={{ backgroundColor: offerExpiryColors(expiry.tone).bg }}>
            <Clock size={11} color={offerExpiryColors(expiry.tone).fg} strokeWidth={2.4} />
            <Text className="font-heavy text-[11px]" style={{ color: offerExpiryColors(expiry.tone).fg }}>
              {expiry.text}
            </Text>
          </View>
        ) : null}
        {o.status === 'accepted' ? (
          <>
            <SuccessBox>You booked {firstName(driverName)}. Your contact details are shared.</SuccessBox>
            <Btn title="View booking" className="mt-3" onPress={onBooking} />
          </>
        ) : open ? (
          <View className="mt-3 flex-row gap-2">
            <Btn title="Decline" variant="secondary" flex onPress={onDecline} />
            <Btn title="Accept offer" flex onPress={onAccept} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

function BriefBubble({ message }: { message: ChatMessage }) {
  const b = message.briefRequest ?? {};
  const [expanded, setExpanded] = useState(false);
  const text = (b.message ?? '').trim();
  const long = text.length > 160;
  return (
    <View className="max-w-[88%] self-end rounded-2xl border-[1.5px] border-[#e3e8ec] bg-[#f7f9fa] p-3.5">
      <View className="self-start rounded-md bg-[#eef2f5] px-2 py-0.5">
        <Text className="font-xheavy text-[10.5px] uppercase text-muted">Your quote request</Text>
      </View>
      <Text className="mt-2 font-xheavy text-[13.5px] text-ink">{[b.startLocation, b.endLocation].filter(Boolean).join(' to ')}</Text>
      <Text className="mt-0.5 font-med text-[12px] text-muted">
        {[shortRange(b.startDate, b.endDate), b.adults ? guestsLong(b.adults, b.children) : null].filter(Boolean).join(', ')}
      </Text>
      {text ? (
        <>
          <Text className="mt-2 font-med text-[12.5px] leading-5 text-ink-soft" numberOfLines={!expanded && long ? 3 : undefined}>
            {text}
          </Text>
          {long ? (
            <Text onPress={() => setExpanded((v) => !v)} className="mt-1 font-heavy text-[12px] text-brand-deep">
              {expanded ? 'Read less' : 'Read more'}
            </Text>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
