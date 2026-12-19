import { apiRequest } from './client';
import type { DriverOverview, Vehicle, EarningsSummary, EarningsHistoryEntry, TripCommissions, AppVersions, LicenseType, LicenseStatus } from '../types';

export const getOverview = () => apiRequest<DriverOverview>('/driver/overview');

export interface LicenseResponse {
  message: string;
  license: {
    type: LicenseType;
    image: string | null;
    status: LicenseStatus;
    submittedAt: string | null;
    reviewedAt: string | null;
    adminNote: string | null;
  };
}

// body: FormData with `licenseType` (+ `licenseImage` file on first submission, optional on
// resubmission if keeping the existing photo) — matches PUT /driver/license on the backend.
export const submitLicense = (form: FormData) =>
  apiRequest<LicenseResponse>('/driver/license', { method: 'PUT', body: form });

export const getVehicles = () =>
  apiRequest<{ vehicles: Vehicle[] } | Vehicle[]>('/driver/vehicles');

export const createVehicle = (form: FormData) =>
  apiRequest<{ vehicle: Vehicle }>('/driver/vehicles', { method: 'POST', body: form });

export const updateVehicle = (id: string, form: FormData) =>
  apiRequest<{ vehicle: Vehicle }>(`/driver/vehicles/${id}`, { method: 'PATCH', body: form });

/**
 * Mirrors VEHICLE_AVAILABILITY_STATUS in the backend's models/Vehicle.js. The API
 * rejects anything else, so keep these two in step.
 */
export const AVAILABILITY_STATUS = {
  AVAILABLE: 'available',
  UNAVAILABLE: 'unavailable',
} as const;

export type AvailabilityStatus = (typeof AVAILABILITY_STATUS)[keyof typeof AVAILABILITY_STATUS];

export interface AvailabilityBlock {
  id: string;
  startDate: string;
  endDate: string;
  status: string;
  note?: string;
}

export const getVehicleAvailability = (vehicleId: string) =>
  apiRequest<{ availability: AvailabilityBlock[] } | AvailabilityBlock[]>(
    `/driver/vehicles/${vehicleId}/availability`
  );

export const deleteVehicle = (id: string) =>
  apiRequest(`/driver/vehicles/${id}`, { method: 'DELETE' });

export const createVehicleAvailability = (
  vehicleId: string,
  payload: { startDate: string; endDate: string; status?: AvailabilityStatus; note?: string }
) =>
  apiRequest(`/driver/vehicles/${vehicleId}/availability`, {
    method: 'POST',
    body: payload,
  });

export const deleteVehicleAvailability = (vehicleId: string, availabilityId: string) =>
  apiRequest(`/driver/vehicles/${vehicleId}/availability/${availabilityId}`, {
    method: 'DELETE',
  });

export const getEarningsSummary = (month?: string) =>
  apiRequest<EarningsSummary>(
    `/driver/earnings/summary${month ? `?month=${encodeURIComponent(month)}` : ''}`
  );

export const getEarningsHistory = () =>
  apiRequest<{ history: EarningsHistoryEntry[] } | EarningsHistoryEntry[]>('/driver/earnings/history');

export const uploadCommissionSlip = (commissionId: string, form: FormData) =>
  apiRequest(`/driver/earnings/${commissionId}/payment-slip`, { method: 'POST', body: form });

// Commission per trip (trips starting from 2027).
export const getTripCommissions = () => apiRequest<TripCommissions>('/driver/commissions');

export const payTripCommissions = (form: FormData) =>
  apiRequest<{ message?: string }>('/driver/commissions/payments', { method: 'POST', body: form });

export const getAppVersions = () => apiRequest<AppVersions>('/settings/app-version', { auth: false });

// Push token registration (backend endpoints added in the backend phase).
export const registerPushToken = (token: string) =>
  apiRequest('/driver/push-token', { method: 'POST', body: { token } });

export const unregisterPushToken = (token: string) =>
  apiRequest('/driver/push-token', { method: 'DELETE', body: { token } });
