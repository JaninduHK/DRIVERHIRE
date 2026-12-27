import { apiRequest } from './client';
import type { Booking, Brief, BriefOffer, ChatMessage, Conversation, MessagesResponse } from '../types';

// ---- Quote requests -------------------------------------------------------

export interface NewBrief {
  startDate: string;
  endDate: string;
  startLocation: string;
  endLocation: string;
  adults: number;
  children: number;
  message: string;
  country: string;
  requiredLicenseType?: string | null;
}

export const createBrief = (payload: NewBrief) =>
  apiRequest<{ brief: Brief }>('/briefs', { method: 'POST', body: payload });

export const listMyBriefs = () => apiRequest<{ briefs: Brief[] }>('/briefs/mine');

export const listBriefOffers = (briefId: string) =>
  apiRequest<{ brief: Brief; offers: BriefOffer[] }>(`/briefs/${briefId}/offers`);

// ---- Chat -----------------------------------------------------------------

export const listConversations = () => apiRequest<{ conversations: Conversation[] }>('/chat/conversations');

export const startConversation = (driverId: string, message: string, vehicleId?: string) =>
  apiRequest<{ conversation: Conversation }>('/chat/conversations', {
    method: 'POST',
    body: { driverId, message, ...(vehicleId ? { vehicleId } : {}) },
  });

export const getMessages = (conversationId: string) =>
  apiRequest<MessagesResponse>(`/chat/conversations/${conversationId}/messages`);

export const sendMessage = (conversationId: string, body: string) =>
  apiRequest<{ message: ChatMessage }>(`/chat/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { body },
  });

export type DeclineReason = 'price' | 'dates' | 'vehicle' | 'other_driver';

export const declineOffer = (offerId: string, reason: DeclineReason, note?: string) =>
  apiRequest(`/chat/offers/${offerId}/decline`, { method: 'POST', body: { reason, note } });

// ---- Bookings ---------------------------------------------------------------

export interface AcceptOfferPayload {
  offerId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  startPoint?: string;
  endPoint?: string;
  specialRequests?: string;
  adults?: number;
  children?: number;
  flightNumber?: string;
}

/** Accepting an offer creates a booking on the offered vehicle. */
export const acceptOffer = (vehicleId: string, payload: AcceptOfferPayload) =>
  apiRequest<{ booking: { id?: string; _id?: string; status?: string }; message?: string }>(
    `/vehicles/${vehicleId}/bookings`,
    { method: 'POST', body: payload }
  );

export const listMyBookings = () => apiRequest<{ bookings: Booking[] } | Booking[]>('/bookings/traveler');

export const cancelBooking = (id: string, reason: string) =>
  apiRequest(`/bookings/${id}/cancel`, { method: 'POST', body: { reason } });

export const submitReview = (bookingId: string, form: FormData) =>
  apiRequest(`/bookings/${bookingId}/reviews`, { method: 'POST', body: form });

// ---- Direct booking from a vehicle page ----------------------------------

export interface AvailabilityQuote {
  startDate: string;
  endDate: string;
  totalDays: number;
  pricePerDay: number | null;
  discountedPricePerDay?: number | null;
  totalPrice: number | null;
  payableTotal?: number | null;
  discount?: { name?: string; discountPercent?: number; amount?: number | null } | null;
  paymentNote?: string;
}

export const checkAvailability = (vehicleId: string, startDate: string, endDate: string) =>
  apiRequest<{ available: boolean; reason?: string; quote?: AvailabilityQuote }>(`/vehicles/${vehicleId}/check-availability`, {
    method: 'POST',
    body: { startDate, endDate },
    auth: false,
  });

export interface BookingRequestPayload {
  startDate: string;
  endDate: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  startPoint?: string;
  specialRequests?: string;
  adults?: number;
  children?: number;
}

/** Without an offer the booking starts as a request; the driver confirms it. */
export const requestBooking = (vehicleId: string, payload: BookingRequestPayload) =>
  apiRequest<{ booking: { id?: string; _id?: string; status?: string }; message?: string }>(`/vehicles/${vehicleId}/bookings`, {
    method: 'POST',
    body: payload,
  });
