import { API_BASE_URL } from '../constants/api.js';
import { getStoredToken, handleSessionExpired } from './authToken.js';

const ADMIN_BASE_URL = `${API_BASE_URL}/admin`;

const parseError = async (response) => {
  try {
    const data = await response.json();

    if (Array.isArray(data?.errors) && data.errors.length > 0) {
      return data.errors.map((error) => error.msg || error.message).join('\n');
    }

    if (typeof data?.message === 'string') {
      return data.message;
    }

    return 'Unexpected server error';
  } catch (error) {
    return 'Unable to parse server response';
  }
};

const authHeaders = () => {
  const token = getStoredToken();
  if (!token) {
    throw new Error('You must be signed in to perform this action.');
  }

  return {
    Authorization: `Bearer ${token}`,
  };
};

const request = async (path, options = {}) => {
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...authHeaders(),
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options.headers || {}),
  };

  const response = await fetch(`${ADMIN_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const message = await parseError(response);
    if (response.status === 401) {
      handleSessionExpired(message);
    }
    throw new Error(message);
  }

  return response.json();
};

const buildQueryString = (params = {}) => {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }
    searchParams.set(key, String(value));
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
};

export const fetchDriverApplications = () => request('/drivers', { method: 'GET' });

export const fetchDriverDetails = (driverId) =>
  request(`/drivers/${driverId}`, { method: 'GET' });

export const updateDriverStatus = (driverId, status) =>
  request(`/drivers/${driverId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const sendDriverEmail = (driverId, payload) =>
  request(`/drivers/${driverId}/email`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const setDriverPassword = (driverId, password) =>
  request(`/drivers/${driverId}/password`, {
    method: 'POST',
    body: JSON.stringify({ password }),
  });

export const fetchLicenseSubmissions = (filters = {}) =>
  request(`/licenses${buildQueryString(filters)}`, { method: 'GET' });

// Correct the licence type on a driver's verification record. The verification
// status is not changed.
export const updateLicenseType = (driverId, licenseType) =>
  request(`/licenses/${driverId}/type`, {
    method: 'PATCH',
    body: JSON.stringify({ licenseType }),
  });

export const updateLicenseStatus = (driverId, payload) =>
  request(`/licenses/${driverId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const updateDriverDetails = (driverId, payload) =>
  request(`/drivers/${driverId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const fetchVehicleSubmissions = () => request('/vehicles', { method: 'GET' });

export const fetchVehicleDetails = (vehicleId) =>
  request(`/vehicles/${vehicleId}`, { method: 'GET' });

export const updateVehicleStatus = (vehicleId, payload) =>
  request(`/vehicles/${vehicleId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

// Ask the driver to verify this vehicle's insurance again. Takes the vehicle off
// the marketplace until they resubmit it and it is approved.
export const requestVehicleInsuranceVerification = (vehicleId, note) =>
  request(`/vehicles/${vehicleId}/insurance/request`, {
    method: 'POST',
    body: JSON.stringify(note ? { note } : {}),
  });

// The verdict on insurance a driver submitted: { status: 'verified' | 'rejected', reason? }.
export const reviewVehicleInsurance = (vehicleId, payload) =>
  request(`/vehicles/${vehicleId}/insurance`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const updateVehicleDetails = (vehicleId, payload) =>
  request(`/vehicles/${vehicleId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const addVehicleImages = (vehicleId, payload) => {
  const body =
    payload instanceof FormData
      ? payload
      : (() => {
          const form = new FormData();
          if (Array.isArray(payload)) {
            payload.forEach((file) => form.append('images', file));
          }
          return form;
        })();
  return request(`/vehicles/${vehicleId}/images`, {
    method: 'POST',
    body,
  });
};

export const removeVehicleImage = (vehicleId, image) =>
  request(`/vehicles/${vehicleId}/images`, {
    method: 'DELETE',
    body: JSON.stringify({ image }),
  });

export const fetchDeletedDrivers = () => request('/deleted-drivers', { method: 'GET' });

export const deleteVehicle = (vehicleId) =>
  request(`/vehicles/${vehicleId}`, { method: 'DELETE' });

export const fetchVehicleAvailability = (vehicleId) =>
  request(`/vehicles/${vehicleId}/availability`, { method: 'GET' });

export const createVehicleAvailability = (vehicleId, payload) =>
  request(`/vehicles/${vehicleId}/availability`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const deleteVehicleAvailability = (vehicleId, availabilityId) =>
  request(`/vehicles/${vehicleId}/availability/${availabilityId}`, { method: 'DELETE' });

export const fetchReviews = (filters = {}) =>
  request(`/reviews${buildQueryString(filters)}`, { method: 'GET' });

export const createReview = (payload) =>
  request('/reviews', {
    method: 'POST',
    // FormData when photos are attached (multipart); plain JSON otherwise.
    body: payload instanceof FormData ? payload : JSON.stringify(payload),
  });

export const bulkImportReviews = (reviews) =>
  request('/reviews/bulk', {
    method: 'POST',
    body: JSON.stringify({ reviews }),
  });

export const updateReviewStatus = (reviewId, payload) =>
  request(`/reviews/${reviewId}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const updateReview = (reviewId, payload) =>
  request(`/reviews/${reviewId}`, {
    method: 'PATCH',
    // FormData when new photos are attached (multipart); plain JSON otherwise.
    body: payload instanceof FormData ? payload : JSON.stringify(payload),
  });

export const removeReviewImage = (reviewId, image) =>
  request(`/reviews/${reviewId}/images`, {
    method: 'DELETE',
    body: JSON.stringify({ image }),
  });

export const fetchAbuseSignals = () =>
  request('/abuse-signals', { method: 'GET' });

export const setDriverMessagingSuspension = (driverId, { hours, reason } = {}) =>
  request(`/drivers/${driverId}/messaging-suspension`, {
    method: 'PATCH',
    body: JSON.stringify({ hours, reason }),
  });

// Keep emailing "new traveller brief" alerts to this driver although they have the app.
export const setDriverBriefAlertEmail = (driverId, enabled) =>
  request(`/drivers/${driverId}/brief-alert-email`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  });

// Also enforce older unpaid months for this driver from `from` ('YYYY-MM'); null stops it.
export const setDriverCommissionEnforceFrom = (driverId, from) =>
  request(`/drivers/${driverId}/commission-enforce-from`, {
    method: 'PATCH',
    body: JSON.stringify({ from }),
  });

// Remove a driver's shared live location (live map and profile) until they share it again.
export const clearDriverLiveLocation = (driverId) =>
  request(`/drivers/${driverId}/live-location`, { method: 'DELETE' });

// Give a driver extra time on unpaid commission (no freeze until `until`); null removes it.
export const setDriverCommissionGrace = (driverId, until) =>
  request(`/drivers/${driverId}/commission-grace`, {
    method: 'PATCH',
    body: JSON.stringify({ until }),
  });

// Mark a driver's email verified (lets them sign in) or not verified.
export const setDriverEmailVerified = (driverId, verified) =>
  request(`/drivers/${driverId}/email-verified`, {
    method: 'PATCH',
    body: JSON.stringify({ verified }),
  });

// Replace a driver's credentials list: [{ section, text, highlight }].
export const setDriverCredentials = (driverId, credentials) =>
  request(`/drivers/${driverId}/credentials`, {
    method: 'PUT',
    body: JSON.stringify({ credentials }),
  });

export const setDriverFeatured = (driverId, featured) =>
  request(`/drivers/${driverId}/featured`, {
    method: 'PATCH',
    body: JSON.stringify({ featured }),
  });

export const reorderFeaturedDrivers = (orderedIds) =>
  request('/drivers/featured-order', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds }),
  });

export const setReviewFeatured = (reviewId, featured) =>
  request(`/reviews/${reviewId}/featured`, {
    method: 'PATCH',
    body: JSON.stringify({ featured }),
  });

export const reorderFeaturedReviews = (orderedIds) =>
  request('/reviews/featured-order', {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds }),
  });

export const deleteReview = (reviewId) =>
  request(`/reviews/${reviewId}`, {
    method: 'DELETE',
  });

export const bulkDeleteReviews = (ids) =>
  request('/reviews/bulk', {
    method: 'DELETE',
    body: JSON.stringify({ ids }),
  });

export const fetchBookings = () =>
  request('/bookings', {
    method: 'GET',
  });

export const fetchBookingDetails = (bookingId) =>
  request(`/bookings/${bookingId}`, { method: 'GET' });

export const updateBooking = (bookingId, payload) =>
  request(`/bookings/${bookingId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const deleteBooking = (bookingId) =>
  request(`/bookings/${bookingId}`, {
    method: 'DELETE',
  });

export const fetchBriefs = () =>
  request('/briefs', {
    method: 'GET',
  });

export const fetchBriefDetails = (briefId) =>
  request(`/briefs/${briefId}`, { method: 'GET' });

export const updateBrief = (briefId, payload) =>
  request(`/briefs/${briefId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const deleteBrief = (briefId) =>
  request(`/briefs/${briefId}`, {
    method: 'DELETE',
  });

export const fetchOffers = () =>
  request('/offers', {
    method: 'GET',
  });

export const updateOfferStatus = (offerId, status) =>
  request(`/offers/${offerId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const deleteOffer = (offerId) =>
  request(`/offers/${offerId}`, {
    method: 'DELETE',
  });

export const fetchConversations = () =>
  request('/conversations', {
    method: 'GET',
  });

export const updateConversationStatus = (conversationId, status) =>
  request(`/conversations/${conversationId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });

export const deleteConversation = (conversationId) =>
  request(`/conversations/${conversationId}`, {
    method: 'DELETE',
  });

export const fetchCommissionDiscounts = () =>
  request('/discounts', {
    method: 'GET',
  });

export const createCommissionDiscount = (payload) =>
  request('/discounts', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const updateCommissionDiscount = (discountId, payload) =>
  request(`/discounts/${discountId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const deleteCommissionDiscount = (discountId) =>
  request(`/discounts/${discountId}`, {
    method: 'DELETE',
  });

export const fetchDriverCommissions = ({ year, month } = {}) =>
  request(`/commissions${buildQueryString({ year, month })}`, {
    method: 'GET',
  });

export const updateDriverCommissionStatus = (driverId, year, month, payload) =>
  request(`/commissions/${driverId}/${year}/${month}/status`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const fetchDriverCommissionBookings = (driverId, year, month) =>
  request(`/commissions/${driverId}/${year}/${month}/bookings`, {
    method: 'GET',
  });

// Commission per trip (trips starting from 2027).
export const fetchAdminTripCommissions = () => request('/trip-commissions', { method: 'GET' });

export const fetchCommissionLedger = (month) => request(`/commission-ledger${buildQueryString({ month })}`, { method: 'GET' });

export const fetchCommissionPayments = (month) => request(`/commission-payments${buildQueryString({ month })}`, { method: 'GET' });

// Slips and held trips waiting for an admin, across both commission systems.
export const fetchCommissionCounts = () => request('/commission-counts', { method: 'GET' });

export const updateTripCommission = (id, payload) =>
  request(`/trip-commissions/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });

export const reviewCommissionPayment = (id, payload) =>
  request(`/commission-payments/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });

export const fetchUsers = () =>
  request('/users', {
    method: 'GET',
  });

// Shows whether erasure would be refused (e.g. upcoming bookings) before trying.
export const fetchUserDeletionPreview = (userId) =>
  request(`/users/${userId}/deletion-preview`, {
    method: 'GET',
  });

export const deleteUserAccount = (userId) =>
  request(`/users/${userId}`, {
    method: 'DELETE',
  });

export const fetchQuoteFunnel = (days = 30) =>
  request(`/reports/quote-funnel?days=${encodeURIComponent(days)}`, {
    method: 'GET',
  });

export const fetchSettings = () =>
  request('/settings', {
    method: 'GET',
  });

export const updateSettings = (payload) =>
  request('/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

// Driver cover photos waiting for approval ('pending'), or 'approved' / 'rejected'.
export const fetchCoverPhotos = (status = 'pending') =>
  request(`/cover-photos?status=${encodeURIComponent(status)}`, { method: 'GET' });

export const reviewDriverCoverPhoto = (driverId, action, note = '') =>
  request(`/drivers/${driverId}/cover-photo`, {
    method: 'PATCH',
    body: JSON.stringify({ action, note }),
  });
