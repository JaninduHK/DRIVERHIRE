import { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar } from './Avatar';
import { Btn, ErrorBox, Field, KeyValues, Note, Sheet } from './ui';
import { useAuth } from '../auth/AuthContext';
import { requestBooking, type AvailabilityQuote } from '../api/trips';
import { updateProfile } from '../api/account';
import { formatMoney } from '../lib/format';
import { daysLabel, firstName, shortRange } from '../lib/trip';

export interface BookingRequestTarget {
  vehicleId: string;
  vehicleModel: string;
  driverName: string;
  driverPhoto?: string | null;
  start: string;
  end: string;
  travellers: number;
  quote: AvailabilityQuote;
}

/** Book a vehicle straight from its page. It goes to the driver as a request to confirm. */
export function BookingRequestSheet({
  target,
  onClose,
  onBooked,
}: {
  target: BookingRequestTarget | null;
  onClose: () => void;
  onBooked: (bookingId: string | null) => void;
}) {
  const { user, setUser } = useAuth();
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState(user?.contactNumber ?? '');
  const [pickup, setPickup] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setError(null);
      setPhone(user?.contactNumber ?? '');
    }
  }, [target, user?.contactNumber]);

  if (!target) return <Sheet visible={false} onClose={onClose}>{null}</Sheet>;
  const q = target.quote;
  const first = firstName(target.driverName);
  const total = q.payableTotal ?? q.totalPrice ?? 0;
  const discount = q.discount?.amount ? q.discount.amount : 0;

  const send = async () => {
    if (!phone.trim()) return setError('Add a phone or WhatsApp number so your driver can reach you.');
    if (!user) return;
    if (note.length > 1000) return setError('Keep the note to 1000 characters or fewer.');
    setError(null);
    setBusy(true);
    try {
      const res = await requestBooking(target.vehicleId, {
        startDate: target.start,
        endDate: target.end,
        fullName: user.name,
        email: user.email,
        phoneNumber: phone.trim(),
        startPoint: pickup.trim() || undefined,
        specialRequests: note.trim() || undefined,
        adults: target.travellers,
        children: 0,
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
      setError(e instanceof Error ? e.message : 'Could not send the request. Please try again.');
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
            Book with {first}
          </Text>
          <Text className="font-med text-[12.5px] text-muted">{target.vehicleModel}</Text>
        </View>
      </View>
      <View className="mt-3.5">
        <KeyValues
          rows={[
            {
              k: shortRange(target.start, target.end),
              v: `${daysLabel(q.totalDays)}, ${target.travellers} traveller${target.travellers === 1 ? '' : 's'}`,
            },
            ...(q.pricePerDay ? [{ k: 'Daily rate', v: formatMoney(q.pricePerDay) }] : []),
            ...(discount ? [{ k: q.discount?.name || 'Discount', v: `−${formatMoney(discount)}` }] : []),
            { k: 'Booking fee', v: '$0' },
            { k: 'You pay the driver', v: formatMoney(total), total: true },
          ]}
        />
      </View>
      <View className="mt-3 gap-3">
        <Field label="Your phone or WhatsApp" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+49 151 2345 6789" />
        <Field label="Pickup place (optional)" value={pickup} onChangeText={setPickup} placeholder="Hotel, airport or town" />
        <Field label={`Note for ${first} (optional)`} value={note} onChangeText={setNote} placeholder="Flight time, places you want to see…" multiline />
      </View>
      <Note left>
        Nothing is charged today. {first} confirms your request, usually within a few hours, and then gets your contact details.{' '}
        {q.paymentNote || (q.totalDays > 1 ? 'No deposit: pay 50% on the first day and the rest on the last day.' : 'No deposit: pay on arrival.')}
      </Note>
      <View className="mt-3">
        <ErrorBox message={error} />
      </View>
      <Btn title="Send booking request" big className="mt-3" loading={busy} onPress={send} />
      <Btn title="Not yet" variant="text" className="mt-1.5" onPress={onClose} />
    </Sheet>
  );
}
