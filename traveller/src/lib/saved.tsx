import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';

// Saved drivers and vehicles live on this device only (v1). Ids only, capped,
// so the stored value stays small.
const KEY = 'cwd_traveller_saved';
const MAX_EACH = 50;

interface SavedState {
  drivers: string[];
  vehicles: string[];
}

interface SavedContextValue extends SavedState {
  isSavedDriver: (id: string) => boolean;
  isSavedVehicle: (id: string) => boolean;
  toggleDriver: (id: string) => void;
  toggleVehicle: (id: string) => void;
}

const SavedContext = createContext<SavedContextValue | undefined>(undefined);

const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [id, ...list].slice(0, MAX_EACH);

export function SavedProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SavedState>({ drivers: [], vehicles: [] });

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<SavedState>;
        setState({
          drivers: Array.isArray(parsed.drivers) ? parsed.drivers : [],
          vehicles: Array.isArray(parsed.vehicles) ? parsed.vehicles : [],
        });
      })
      .catch(() => {});
  }, []);

  const update = useCallback((next: (prev: SavedState) => SavedState) => {
    setState((prev) => {
      const value = next(prev);
      SecureStore.setItemAsync(KEY, JSON.stringify(value)).catch(() => {});
      return value;
    });
  }, []);

  const value = useMemo<SavedContextValue>(
    () => ({
      ...state,
      isSavedDriver: (id) => state.drivers.includes(id),
      isSavedVehicle: (id) => state.vehicles.includes(id),
      toggleDriver: (id) => update((prev) => ({ ...prev, drivers: toggle(prev.drivers, id) })),
      toggleVehicle: (id) => update((prev) => ({ ...prev, vehicles: toggle(prev.vehicles, id) })),
    }),
    [state, update]
  );

  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export const useSaved = () => {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error('useSaved must be used within SavedProvider');
  return ctx;
};
