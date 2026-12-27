import { apiRequest } from './client';
import type { Driver, DriverVehicleCard, Review, Vehicle } from '../types';

// Public browsing: no sign-in needed.
export const listDrivers = () => apiRequest<{ drivers: Driver[] }>('/drivers', { auth: false });

export const getDriver = (id: string) =>
  apiRequest<{ driver: Driver; vehicles: DriverVehicleCard[] }>(`/drivers/${id}`, { auth: false });

export const getDriverReviews = (id: string) =>
  apiRequest<{ reviews: Review[] }>(`/drivers/${id}/reviews`, { auth: false });

export interface VehicleFilters {
  search?: string;
  minSeats?: number;
  sort?: string;
  /** YYYY-MM-DD; with both set the server keeps only vehicles free on those dates. */
  startDate?: string;
  endDate?: string;
}

export const listVehicles = (filters: VehicleFilters = {}) => {
  const params = new URLSearchParams();
  if (filters.search) params.set('search', filters.search);
  if (filters.minSeats) params.set('minSeats', String(filters.minSeats));
  if (filters.startDate && filters.endDate) {
    params.set('startDate', filters.startDate);
    params.set('endDate', filters.endDate);
  }
  params.set('sort', filters.sort || 'recommended');
  return apiRequest<{ vehicles: Vehicle[]; meta?: { total?: number } }>(`/vehicles?${params.toString()}`, {
    auth: false,
  });
};

export const getVehicle = (id: string) =>
  apiRequest<{ vehicle: Vehicle } | Vehicle>(`/vehicles/${id}`, { auth: false });

export const getVehicleReviews = (id: string) =>
  apiRequest<{ reviews: Review[] }>(`/vehicles/${id}/reviews`, { auth: false });

export const getLatestReviews = (limit = 6) =>
  apiRequest<{ reviews: Review[] }>(`/reviews/latest?limit=${limit}`, { auth: false });
