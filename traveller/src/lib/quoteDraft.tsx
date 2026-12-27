import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { isoInDays } from './trip';

export type DriverType = 'tourist' | 'guide' | 'any';

export interface QuoteDraft {
  from: string;
  to: string;
  start: string;
  end: string;
  adults: number;
  children: number;
  places: string[];
  /** One line per date (YYYY-MM-DD): a place or activity for that day. */
  dayPlans: Record<string, string>;
  /** Dates inside the trip when no driver is needed. */
  daysOff: string[];
  driverType: DriverType;
  note: string;
  country: string;
  /** Set when the traveller tapped "Ask for quote" on one driver. */
  target: { id: string; name: string; vehicleId?: string } | null;
  /** With a target: also send the request to other free drivers. */
  alsoOthers: boolean;
}

const blank = (): QuoteDraft => ({
  from: 'Colombo Airport',
  to: '',
  start: isoInDays(14),
  end: isoInDays(20),
  adults: 2,
  children: 0,
  places: [],
  dayPlans: {},
  daysOff: [],
  driverType: 'any',
  note: '',
  country: '',
  target: null,
  alsoOthers: true,
});

interface Ctx {
  draft: QuoteDraft;
  update: (patch: Partial<QuoteDraft>) => void;
  reset: (patch?: Partial<QuoteDraft>) => void;
}

const QuoteDraftContext = createContext<Ctx | undefined>(undefined);

export function QuoteDraftProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<QuoteDraft>(blank);
  const update = useCallback((patch: Partial<QuoteDraft>) => setDraft((d) => ({ ...d, ...patch })), []);
  const reset = useCallback((patch: Partial<QuoteDraft> = {}) => setDraft({ ...blank(), ...patch }), []);
  const value = useMemo(() => ({ draft, update, reset }), [draft, update, reset]);
  return <QuoteDraftContext.Provider value={value}>{children}</QuoteDraftContext.Provider>;
}

export const useQuoteDraft = () => {
  const ctx = useContext(QuoteDraftContext);
  if (!ctx) throw new Error('useQuoteDraft must be used within QuoteDraftProvider');
  return ctx;
};
