import type { TagTone } from '../components/ui';
import { isPast } from './trip';
import type { Booking } from '../types';

export const bookingTag = (b: Booking): { label: string; tone: TagTone } => {
  if (b.status === 'cancelled') return { label: 'Cancelled', tone: 'neutral' };
  if (b.status === 'rejected') return { label: 'Declined', tone: 'red' };
  if (isPast(b.endDate)) return { label: 'Completed', tone: 'neutral' };
  if (b.status === 'pending') return { label: 'Waiting', tone: 'amber' };
  return { label: 'Confirmed', tone: 'green' };
};

export const isUpcoming = (b: Booking) => ['confirmed', 'pending'].includes(String(b.status)) && !isPast(b.endDate);
