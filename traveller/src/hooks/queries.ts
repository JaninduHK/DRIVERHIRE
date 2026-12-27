import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getDriver, getDriverReviews, getLatestReviews, getVehicle, getVehicleReviews, listDrivers, listVehicles, type VehicleFilters } from '../api/catalog';
import { getMessages, listBriefOffers, listConversations, listMyBookings, listMyBriefs } from '../api/trips';
import { useAuth } from '../auth/AuthContext';
import type { Booking, Vehicle } from '../types';

// Keys under 'me' belong to the signed-in traveller and are cleared on logout.
export const qk = {
  drivers: ['drivers'] as const,
  driver: (id: string) => ['driver', id] as const,
  driverReviews: (id: string) => ['driver', id, 'reviews'] as const,
  vehicles: (f: VehicleFilters) => ['vehicles', f] as const,
  vehicle: (id: string) => ['vehicle', id] as const,
  vehicleReviews: (id: string) => ['vehicle', id, 'reviews'] as const,
  latestReviews: ['reviews', 'latest'] as const,
  briefs: ['me', 'briefs'] as const,
  briefOffers: (id: string) => ['me', 'briefs', id, 'offers'] as const,
  conversations: ['me', 'conversations'] as const,
  messages: (id: string) => ['me', 'messages', id] as const,
  bookings: ['me', 'bookings'] as const,
};

export const useDrivers = () =>
  useQuery({ queryKey: qk.drivers, queryFn: async () => (await listDrivers()).drivers ?? [], staleTime: 5 * 60_000 });

export const useDriver = (id: string) =>
  useQuery({ queryKey: qk.driver(id), queryFn: () => getDriver(id), enabled: Boolean(id) });

export const useDriverReviews = (id: string) =>
  useQuery({ queryKey: qk.driverReviews(id), queryFn: async () => (await getDriverReviews(id)).reviews ?? [], enabled: Boolean(id) });

export const useVehicles = (filters: VehicleFilters = {}) =>
  useQuery({
    queryKey: qk.vehicles(filters),
    queryFn: async () => (await listVehicles(filters)).vehicles ?? [],
    staleTime: 5 * 60_000,
    // Changing the trip dates keeps the current list on screen while the new one loads.
    placeholderData: keepPreviousData,
  });

export const useVehicle = (id: string) =>
  useQuery({
    queryKey: qk.vehicle(id),
    queryFn: async () => {
      const res = await getVehicle(id);
      return ('vehicle' in res ? res.vehicle : res) as Vehicle;
    },
    enabled: Boolean(id),
  });

export const useVehicleReviews = (id: string) =>
  useQuery({ queryKey: qk.vehicleReviews(id), queryFn: async () => (await getVehicleReviews(id)).reviews ?? [], enabled: Boolean(id) });

export const useLatestReviews = () =>
  useQuery({ queryKey: qk.latestReviews, queryFn: async () => (await getLatestReviews(6)).reviews ?? [], staleTime: 30 * 60_000 });

// ---- Signed-in data -------------------------------------------------------

export const useBriefs = () => {
  const { isSignedIn } = useAuth();
  return useQuery({ queryKey: qk.briefs, queryFn: async () => (await listMyBriefs()).briefs ?? [], enabled: isSignedIn });
};

export const useBriefOffers = (id: string) => {
  const { isSignedIn } = useAuth();
  return useQuery({ queryKey: qk.briefOffers(id), queryFn: () => listBriefOffers(id), enabled: isSignedIn && Boolean(id) });
};

export const useConversations = () => {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: qk.conversations,
    queryFn: async () => (await listConversations()).conversations ?? [],
    enabled: isSignedIn,
    refetchInterval: 30_000,
  });
};

export const useMessages = (id: string) => {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: qk.messages(id),
    queryFn: () => getMessages(id),
    enabled: isSignedIn && Boolean(id),
    refetchInterval: 8_000,
  });
};

export const useBookings = () => {
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: qk.bookings,
    queryFn: async () => {
      const res = await listMyBookings();
      return (Array.isArray(res) ? res : res.bookings ?? []) as Booking[];
    },
    enabled: isSignedIn,
  });
};
