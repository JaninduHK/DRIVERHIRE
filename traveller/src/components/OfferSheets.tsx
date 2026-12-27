import { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from './Avatar';
import { Btn, ErrorBox, Field, KeyValues, Note, Sheet } from './ui';
import { OfferInclusionList } from './OfferInclusions';
import { useAuth } from '../auth/AuthContext';
import { acceptOffer, declineOffer, type DeclineReason } from '../api/trips';
import { updateProfile } from '../api/account';
import { qk } from '../hooks/queries';
import { firstName, guestsLong, shortRange, tripDays, daysLabel } from '../lib/trip';
import type { Offer } from '../types';

export interface AcceptTarget {
  offerId: string;
  vehicleId: string;
  driverName: string;
  driverPhoto?: string | null;
  vehicleModel?: string;
  offer: Offer;
  /** From the quote request, when known. */
  trip?: { from?: string; to?: string; adults?: number; children?: number };
}

const offerVehicleId = (offer: Offer): string | null => {
  const v = offer.vehicle;
  if (!v) return null;
  if (typeof v === 'string') return v;
  return v.id || v._id || null;
};
export { offerVehicleId };

/** "Accept X's offer?" — creates the booking (confirmed straight away). */
export function AcceptSheet({
  target,
  onClose,
  onBooked,
}: {
  target: AcceptTarget | null;
  onClose: () => void;
  onBooked: (bookingId: string | null) => void;
}) {
  const { user, setUser } = useAuth();
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState(user?.contactNumber ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setError(null);
      setPhone(user?.contactNumber ?? '');
    }
  }, [target, user?.contactNumber]);

  if (!target) return <Sheet visible={false} onClose={onClose}>{null}</Sheet>;
  const o = target.offer;
  const days = tripDays(o.startDate, o.endDate);
  const first = firstName(target.driverName);
  const total = o.totalPrice ?? 0;

  const confirm = async () => {
    if (!phone.trim()) return setError('Add a phone or WhatsApp number so your driver can reach you.');
    if (!user) return;
    setError(null);
    setBusy(true);
    try {
      const res = await acceptOffer(target.vehicleId, {
        offerId: target.offerId,
        fullName: user.name,
        email: user.email,
        phoneNumber: phone.trim(),
        startPoint: target.trip?.from,
        endPoint: target.trip?.to,
        adults: target.trip?.adults,
        children: target.trip?.children,
      });
      if (phone.trim() !== (user.contactNumber ?? '')) {
        updateProfile({ contactNumber: phone.trim() })
          .then((r) => setUser('user' in r ? r.user : r))
          .catch(() => {});
      }
      queryClient.invalidateQueries({ queryKey: ['me'] });
      const b = res.booking as { id?: string; _id?: string };
      onBooked(b?.id || b?._id || null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not book. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible onClose={onClose}>
      <View className="flex-row items-center gap-3">
        <Avatar name={target.driverName} uri={target.driverPhoto} size={46} rounded={14} />
        <View className="flex-1">
          <Text className="font-xheavy text-[21px] text-ink" style={{ letterSpacing: -0.4 }}>
            Accept {first}&rsquo;s offer?
          </Text>
          <Text className="font-med text-[12.5px] text-muted">
            {[target.vehicleModel, o.totalKms ? `${o.totalKms} km included` : null].filter(Boolean).join(', ')}
          </Text>
        </View>
      </View>
      <View className="mt-3.5">
        <KeyValues
          rows={[
            { k: shortRange(o.startDate, o.endDate), v: [daysLabel(days), target.trip?.adults ? guestsLong(target.trip.adults, target.trip.children) : ''].filter(Boolean).join(', ') },
            ...(days > 1 ? [{ k: 'Daily rate', v: `$${Math.round(total / days)}` }] : []),
            ...(o.pricePerExtraKm ? [{ k: 'Extra km', v: `$${o.pricePerExtraKm.toFixed(2)} per km` }] : []),
            { k: 'Booking fee', v: '$0' },
            { k: 'You pay the driver', v: `$${Math.round(total)}`, total: true },
          ]}
        />
      </View>
      <OfferInclusionList inclusions={o.inclusions} className="mt-2" />
      <View className="mt-3">
        <Field label="Your phone or WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+49 151 2345 6789" />
      </View>
      <Note left>
        Nothing is charged today. Your booking is confirmed straight away and {first} gets your contact details.{' '}
        {days > 1 ? 'No deposit: pay 50% on the first day and the rest on the last day.' : 'No deposit: pay on arrival.'}
      </Note>
      <View className="mt-3">
        <ErrorBox message={error} />
      </View>
      <Btn title="Book this driver" big className="mt-3" loading={busy} onPress={confirm} />
      <Btn title="Not yet" variant="text" className="mt-1.5" onPress={onClose} />
    </Sheet>
  );
}

const REASONS: { key: DeclineReason; label: string }[] = [
  { key: 'price', label: 'The price is too high' },
  { key: 'dates', label: 'The dates do not work' },
  { key: 'vehicle', label: 'I need a different vehicle' },
  { key: 'other_driver', label: 'I chose another driver' },
];

/** Turn down an offer with a reason the driver sees in chat. */
export function DeclineSheet({
  offerId,
  driverName,
  onClose,
  onDone,
}: {
  offerId: string | null;
  driverName: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (offerId) {
      setReason(null);
      setNote('');
      setError(null);
    }
  }, [offerId]);

  const submit = async () => {
    if (!offerId || !reason) return setError('Pick a reason.');
    setBusy(true);
    try {
      await declineOffer(offerId, reason, note.trim() || undefined);
      queryClient.invalidateQueries({ queryKey: ['me'] });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not decline. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={Boolean(offerId)} onClose={onClose}>
      <Text className="font-xheavy text-[21px] text-ink">Decline this offer?</Text>
      <Text className="mt-1 font-med text-[13px] text-muted">We tell {firstName(driverName)} why, so they can send a better one.</Text>
      <View className="mt-3 gap-2">
        {REASONS.map((r) => {
          const on = reason === r.key;
          return (
            <Pressable
              key={r.key}
              onPress={() => setReason(r.key)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              className={`rounded-[13px] border-[1.5px] px-[13px] py-3 ${on ? 'border-brand-deep bg-brand-soft' : 'border-line bg-white'}`}
            >
              <Text className={`text-[14px] ${on ? 'font-xheavy text-ink' : 'font-semi text-ink-soft'}`}>{r.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View className="mt-3">
        <Field label="Note for the driver (optional)" value={note} onChangeText={setNote} placeholder="e.g. Could you do it for $250?" maxLength={300} />
      </View>
      <View className="mt-3">
        <ErrorBox message={error} />
      </View>
      <Btn title="Decline offer" variant="danger" big className="mt-3" loading={busy} onPress={submit} />
      <Btn title="Keep offer" variant="text" className="mt-1.5" onPress={onClose} />
    </Sheet>
  );
}
