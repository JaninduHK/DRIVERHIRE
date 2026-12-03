import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from '../i18n/router.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { translateLicenseType } from '../i18n/labels.js';
import { useLoaderData, useSearchParams } from 'react-router';
import { Car, Check, ChevronDown, Loader2, MapPin, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { fetchDriverDirectory } from '../services/driverDirectoryApi.js';
import { Avatar } from '../components/dashboard/primitives.jsx';
import { LicenseIconBadge, LicenseTypeChip } from '../components/LicenseBadge.jsx';
import { getLicenseBadge } from '../constants/driverLicense.js';
import { LOCATIONS, SERVICE_AREAS, driverTownSlug, getLocationBySlug } from '../constants/locations.js';

const formatCurrency = (value) => (!Number.isFinite(value) ? '$0' : `$${value.toLocaleString('en-US')}`);
const yearsLabel = (years, t) => {
  const value = Number(years);
  if (!Number.isFinite(value) || value <= 0) return t('drivers.card.newGuide');
  return t('drivers.card.years', { count: Math.round(value) });
};

// Perk values are matched against the drivers' English badges, so they stay in
// English; drivers.perks.<key> is what the visitor sees.
const PERKS = ['English speaking', 'Airport meet & greet', 'Fuel included', 'Meals covered', 'Large luggage'];
const PERK_KEYS = {
  'English speaking': 'englishSpeaking',
  'Airport meet & greet': 'airportMeetGreet',
  'Fuel included': 'fuelIncluded',
  'Meals covered': 'mealsCovered',
  'Large luggage': 'largeLuggage',
};
const perkLabel = (perk, t) => (PERK_KEYS[perk] ? t(`drivers.perks.${PERK_KEYS[perk]}`) : perk);
// Option labels that are translation keys; numeric ones ('$80+', '4.0★ +') are shown as-is.
const KEYED_LABELS = ['any', 'under50', 'years5', 'years10', 'chauffeurGuide', 'recommended', 'highestRated', 'mostExperienced'];
const optionLabel = (label, t) => (KEYED_LABELS.includes(label) ? t(`drivers.options.${label}`) : label);
const PRICE_PRESETS = [
  { label: 'any', min: '', max: '' },
  { label: 'under50', min: '', max: '50' },
  { label: '$50 – $80', min: '50', max: '80' },
  { label: '$80+', min: '80', max: '' },
];
const RATING_OPTIONS = [
  { value: '', label: 'any' },
  { value: '4', label: '4.0★ +' },
  { value: '4.5', label: '4.5★ +' },
];
const EXPERIENCE_OPTIONS = [
  { value: '', label: 'any' },
  { value: '5', label: 'years5' },
  { value: '10', label: 'years10' },
];
// Values must match User.licenseType exactly; the API only exposes licenseType
// once the licence has been approved, so these filter on verified badges only.
const LICENSE_OPTIONS = [
  { value: 'Tourist Driver', label: 'Tourist Driver' },
  { value: 'Chauffeur Guide Lecturer', label: 'chauffeurGuide' },
];

const SORT_OPTIONS = [
  { value: 'recommended', label: 'recommended' },
  { value: 'reviews_desc', label: 'highestRated' },
  { value: 'experience_desc', label: 'mostExperienced' },
];

const defaultFilters = {
  search: '',
  town: '', // base-town slug from constants/locations.js

  sort: 'recommended',
  perks: [],
  licenseTypes: [],
  minPrice: '',
  maxPrice: '',
  minReview: '',
  minExperience: '',
};

const withLicenseToggled = (list, value) =>
  (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

const perkMatch = (driver, perk) => {
  const badges = (driver.badges || []).join(' ').toLowerCase();
  if (perk === 'English speaking') return Boolean(driver.hasEnglishDriver) || badges.includes('english');
  const kw = perk.toLowerCase().split(' ')[0];
  return badges.includes(kw);
};

// 'Tourist Driver' is the licence name itself, translated like everywhere else.
const licenseOptionLabel = (option, t) =>
  option.label === 'Tourist Driver' ? translateLicenseType(option.value, t) : optionLabel(option.label, t);

const DriversDirectory = () => {
  const { t } = useI18n();
  // Seeded by the server loader so the full list is in the SSR HTML (crawlable).
  const loaderData = useLoaderData();
  const seededDrivers = loaderData?.drivers || [];
  const [state, setState] = useState({ loading: false, error: '', drivers: seededDrivers });
  // /drivers?town=galle opens the list already filtered to that town.
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState(() => {
    const town = getLocationBySlug(searchParams.get('town'))?.slug || '';
    return { ...defaultFilters, town };
  });
  const [sheetOpen, setSheetOpen] = useState(false);

  const loadDrivers = useCallback(async () => {
    // Only show the loading state when we have nothing yet — after SSR we refresh silently.
    setState((prev) => ({ ...prev, loading: prev.drivers.length === 0, error: '' }));
    try {
      const response = await fetchDriverDirectory();
      setState({ loading: false, error: '', drivers: response?.drivers || [] });
    } catch (error) {
      setState((prev) => ({
        loading: false,
        error: prev.drivers.length ? '' : error?.message || t('drivers.loadError'),
        drivers: prev.drivers,
      }));
    }
  }, []);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  // Towns that have at least one driver (based there, or available there via
  // "Also available in"), in list order, with how many.
  const townOptions = useMemo(() => {
    const counts = new Map();
    for (const driver of state.drivers) {
      const towns = new Set([driverTownSlug(driver)]);
      for (const slug of driver.serviceAreas || []) {
        SERVICE_AREAS.find((area) => area.slug === slug)?.towns.forEach((town) => towns.add(town));
      }
      towns.delete(null);
      for (const town of towns) counts.set(town, (counts.get(town) || 0) + 1);
    }
    return LOCATIONS.filter((location) => counts.has(location.slug) || location.slug === filters.town).map((location) => ({
      slug: location.slug,
      name: location.name,
      count: counts.get(location.slug) || 0,
    }));
  }, [state.drivers, filters.town]);

  const filteredDrivers = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    const minPrice = Number(filters.minPrice);
    const maxPrice = Number(filters.maxPrice);
    const minReview = Number(filters.minReview);
    const minExp = Number(filters.minExperience);

    // A town filter matches drivers based there, and drivers who added an area covering
    // it under "Also available in" (those are listed after the local ones).
    const townAreas = filters.town ? SERVICE_AREAS.filter((area) => area.towns.includes(filters.town)).map((area) => area.slug) : [];
    const basedInTown = (driver) => driverTownSlug(driver) === filters.town;
    const availableInTown = (driver) => (driver.serviceAreas || []).some((slug) => townAreas.includes(slug));

    const matches = (driver) => {
      if (filters.town && !basedInTown(driver) && !availableInTown(driver)) return false;
      if (term) {
        const haystack = [driver.name, driver.description, driver.location?.label, ...(driver.badges || [])]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (filters.perks.length && !filters.perks.every((p) => perkMatch(driver, p))) return false;
      if (filters.licenseTypes.length && !filters.licenseTypes.includes(driver.licenseType)) return false;
      const price = Number(driver.averagePricePerDay) || 0;
      if (filters.minPrice !== '' && Number.isFinite(minPrice) && price < minPrice) return false;
      if (filters.maxPrice !== '' && Number.isFinite(maxPrice) && price > maxPrice) return false;
      if (filters.minReview !== '' && (Number(driver.reviewScore) || 0) < minReview) return false;
      if (filters.minExperience !== '' && (Number(driver.experienceYears) || 0) < minExp) return false;
      return true;
    };

    const sortFn = (a, b) => {
      switch (filters.sort) {
        case 'experience_desc':
          return (b.experienceYears || 0) - (a.experienceYears || 0);
        case 'reviews_desc':
          return (b.reviewScore || 0) - (a.reviewScore || 0);
        default:
          // "Recommended" is ranked server-side (proven drivers first, newcomers
          // salted in, rotated daily) — preserve that order rather than re-sorting.
          return 0;
      }
    };

    const list = [...state.drivers].filter(matches).sort(sortFn);
    if (!filters.town) return list;
    return [...list.filter(basedInTown), ...list.filter((driver) => !basedInTown(driver))];
  }, [filters, state.drivers]);

  const set = (patch) => setFilters((prev) => ({ ...prev, ...patch }));
  const englishOn = filters.perks.includes('English speaking');
  const otherPerks = filters.perks.filter((p) => p !== 'English speaking');
  const priceActive = Boolean(filters.minPrice || filters.maxPrice);
  const activeCount =
    (filters.town ? 1 : 0) +
    filters.perks.length +
    filters.licenseTypes.length +
    (priceActive ? 1 : 0) +
    (filters.minReview ? 1 : 0) +
    (filters.minExperience ? 1 : 0);
  const hasAnyFilter = activeCount > 0 || filters.search || filters.sort !== 'recommended';

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink">
      <div className="sticky top-0 z-20 border-b border-hairline bg-white">
        <div className="mx-auto max-w-6xl px-4 pb-2.5 pt-3 sm:px-6">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-brand-dark">{t('drivers.eyebrow')}</p>
          <h1 className="mb-2.5 mt-1 text-[21px] font-extrabold tracking-tight text-ink lg:text-[26px]">{t('drivers.title')}</h1>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-soft" />
              <input
                value={filters.search}
                onChange={(e) => set({ search: e.target.value })}
                placeholder={t('drivers.searchPlaceholder')}
                className="h-[46px] w-full min-w-0 rounded-[14px] border-[1.5px] border-[#e2e8ea] bg-white pl-10 pr-3 text-[13.5px] text-ink placeholder:text-[#adb8c0] focus:border-brand focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label={t('drivers.filters.title')}
              className="relative grid h-[46px] w-[46px] flex-shrink-0 place-items-center rounded-[14px] bg-ink text-white"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.8} />
              {activeCount > 0 ? (
                <span className="absolute -right-1.5 -top-1.5 grid min-w-[19px] place-items-center rounded-full border-2 border-white bg-brand px-1 text-[11px] font-extrabold text-white">
                  {activeCount}
                </span>
              ) : null}
            </button>
          </div>
          <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-0.5">
            <TownSelect value={filters.town} options={townOptions} onChange={(town) => set({ town })} variant="chip" />
            <button
              type="button"
              onClick={() =>
                set({ perks: englishOn ? filters.perks.filter((p) => p !== 'English speaking') : [...filters.perks, 'English speaking'] })
              }
              className={`flex flex-shrink-0 items-center gap-1.5 rounded-full px-[13px] text-[13px] font-bold transition ${
                englishOn ? 'bg-brand py-[9px] text-white' : 'border-[1.5px] border-[#e2e8ea] bg-white py-2 font-semibold text-ink-soft'
              }`}
            >
              {perkLabel('English speaking', t)}
              {englishOn ? <X className="h-[11px] w-[11px]" strokeWidth={2.5} /> : null}
            </button>
            {LICENSE_OPTIONS.map((o) => {
              const on = filters.licenseTypes.includes(o.value);
              const badge = getLicenseBadge(o.value);
              const Icon = badge?.icon;
              return (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => set({ licenseTypes: withLicenseToggled(filters.licenseTypes, o.value) })}
                  className={`flex flex-shrink-0 items-center gap-1.5 rounded-full px-[13px] text-[13px] font-bold transition ${
                    on ? 'bg-brand py-[9px] text-white' : 'border-[1.5px] border-[#e2e8ea] bg-white py-2 font-semibold text-ink-soft'
                  }`}
                >
                  {Icon ? <Icon className={`h-[13px] w-[13px] ${on ? 'text-white' : badge.iconClass}`} strokeWidth={2.4} /> : null}
                  {licenseOptionLabel(o, t)}
                  {on ? <X className="h-[11px] w-[11px]" strokeWidth={2.5} /> : null}
                </button>
              );
            })}
            {otherPerks.length ? (
              <ActiveChip onClear={() => set({ perks: englishOn ? ['English speaking'] : [] })}>
                {otherPerks.length === 1 ? perkLabel(otherPerks[0], t) : t('drivers.chips.perksCount', { count: otherPerks.length })}
              </ActiveChip>
            ) : (
              <ChevronChip onClick={() => setSheetOpen(true)}>{t('drivers.chips.perks')}</ChevronChip>
            )}
            {priceActive ? (
              <ActiveChip onClear={() => set({ minPrice: '', maxPrice: '' })}>
                ${filters.minPrice || '0'}{filters.maxPrice ? `–$${filters.maxPrice}` : '+'}
              </ActiveChip>
            ) : (
              <ChevronChip onClick={() => setSheetOpen(true)}>{t('drivers.chips.price')}</ChevronChip>
            )}
            {filters.minReview ? (
              <ActiveChip onClear={() => set({ minReview: '' })}>{filters.minReview}★ +</ActiveChip>
            ) : (
              <ChevronChip onClick={() => setSheetOpen(true)}>{t('drivers.chips.reviews')}</ChevronChip>
            )}
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-20 pt-4 sm:px-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[12px] font-extrabold uppercase tracking-[0.05em] text-muted-soft">
            {state.loading ? t('drivers.loading') : t('drivers.count', { count: filteredDrivers.length })}
          </span>
          {hasAnyFilter ? (
            <button type="button" onClick={() => setFilters(defaultFilters)} className="text-[12.5px] font-bold text-brand-dark">
              {t('drivers.clearFilters')}
            </button>
          ) : null}
        </div>

        {state.loading ? (
          <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted">
            <Loader2 className="h-5 w-5 animate-spin text-brand" /> {t('drivers.loadingDrivers')}
          </div>
        ) : state.error ? (
          <div className="rounded-[18px] bg-white p-6 text-center text-sm shadow-card">
            <p className="text-[#e11d48]">{state.error}</p>
            <button type="button" onClick={loadDrivers} className="mt-3 rounded-full border border-[#e2e8ea] px-4 py-2 text-xs font-bold text-ink transition hover:border-muted-soft">
              {t('drivers.tryAgain')}
            </button>
          </div>
        ) : filteredDrivers.length === 0 ? (
          <div className="rounded-[18px] bg-white p-10 text-center text-sm text-muted shadow-card">
            <Car className="mx-auto mb-3 h-9 w-9 text-muted-soft" />
            {t('drivers.empty')}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDrivers.map((driver, index) => (
              <DriverCard key={driver.id} driver={driver} tone={['amber', 'purple', 'blue'][index % 3]} />
            ))}
          </div>
        )}
      </div>

      {sheetOpen ? (
        <DriverFilterSheet
          filters={filters}
          set={set}
          townOptions={townOptions}
          count={filteredDrivers.length}
          onReset={() => setFilters(defaultFilters)}
          onClose={() => setSheetOpen(false)}
        />
      ) : null}
    </div>
  );
};

const ActiveChip = ({ children, onClear }) => {
  const { t } = useI18n();
  return (
  <span className="flex flex-shrink-0 items-center gap-1.5 rounded-full bg-brand px-[13px] py-[9px] text-[13px] font-bold text-white">
    {children}
    <button type="button" onClick={onClear} aria-label={t('drivers.clear')} className="grid place-items-center">
      <X className="h-[11px] w-[11px]" strokeWidth={2.5} />
    </button>
  </span>
  );
};

const ChevronChip = ({ children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex flex-shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-[#e2e8ea] bg-white px-[13px] py-2 text-[13px] font-semibold text-ink-soft transition hover:border-muted-soft"
  >
    {children}
    <ChevronDown className="h-3.5 w-3.5 text-muted-soft" />
  </button>
);

// Also used by the city pages (CityDriversPage).
export const DriverCard = ({ driver, tone }) => {
  const { t } = useI18n();
  const cityLabel = driver.location?.label || driver.address || t('drivers.card.sriLanka');
  const rating = Number(driver.reviewScore) > 0 ? Number(driver.reviewScore).toFixed(1) : '—';
  const reviews = driver.reviewCount ?? 0;
  const averagePrice = Number(driver.averagePricePerDay);
  const rate = Number.isFinite(averagePrice) && averagePrice > 0 ? formatCurrency(averagePrice) : t('drivers.card.quote');
  const chips = [driver.featuredVehicle?.model || t('drivers.card.multidayTours'), cityLabel].filter(Boolean);

  return (
    <article className="flex flex-col rounded-[20px] border border-[#e9edeb] bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex items-center gap-3">
        <div className="grid h-16 w-16 flex-shrink-0 place-items-center overflow-hidden rounded-full bg-[#e9f8ef] text-[21px] font-extrabold text-brand-dark">
          {driver.profilePhoto ? (
            <img src={driver.profilePhoto} alt={driver.name} className="h-full w-full object-cover" />
          ) : (
            <Avatar name={driver.name} tone={tone} className="h-full w-full rounded-full text-[21px]" />
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-[7px]">
            <h3 className="text-[16.5px] font-extrabold">{driver.name}</h3>
            <LicenseIconBadge licenseType={driver.licenseType} />
          </div>
          {driver.licenseType ? (
            <LicenseTypeChip licenseType={driver.licenseType} />
          ) : (
            <div className="mt-[3px] text-[12.5px] font-semibold text-muted-soft">{cityLabel}</div>
          )}
        </div>
      </div>
      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-[13.5px] font-bold">
        {reviews > 0 ? (
          <>
            <Star className="h-[15px] w-[15px] fill-[#f5b400] text-[#f5b400]" />
            {rating}
            <span className="font-semibold text-muted-soft">· {t('drivers.card.reviews', { count: reviews })} · {yearsLabel(driver.experienceYears, t)}</span>
          </>
        ) : (
          <span className="font-semibold text-muted-soft">{t('drivers.card.noReviews')} · {yearsLabel(driver.experienceYears, t)}</span>
        )}
      </div>
      {/* data-nosnippet: a driver's own bio should never become this page's Google snippet. */}
      <p data-nosnippet className="mt-[11px] flex-1 text-[14px] leading-[1.6] text-muted line-clamp-3">
        {driver.description || t('drivers.card.fallback')}
      </p>
      <div className="mt-3.5 flex flex-wrap gap-[7px]">
        {chips.map((chip) => (
          <span key={chip} className="rounded-full bg-[#eef1f0] px-3 py-1.5 text-[11.5px] font-semibold text-ink-soft">
            {chip}
          </span>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between gap-2.5 border-t border-[#f0f3f2] pt-3.5">
        <div>
          <div className="text-[11px] font-bold tracking-[.04em] text-muted-soft">{t('drivers.card.avgDailyRate')}</div>
          <div className="text-[17px] font-extrabold">{rate}<span className="text-[12.5px] font-semibold text-muted-soft">{t('drivers.card.perDay')}</span></div>
        </div>
        <Link to={`/drivers/${driver.id}`} className="inline-flex min-h-[44px] items-center rounded-[11px] bg-[#e9f8ef] px-4 text-[13.5px] font-bold text-brand-dark">
          {t('drivers.card.viewDriver')}
        </Link>
      </div>
    </article>
  );
};

// Base-town filter: only towns that have drivers, with how many. `variant="chip"` is the
// compact version for the quick-filter row; the default fills the filter sheet.
const TownSelect = ({ value, options, onChange, variant }) => {
  const { t } = useI18n();
  const chip = variant === 'chip';
  const active = Boolean(value);
  const selectCls = chip
    ? `h-full appearance-none rounded-full bg-transparent pl-8 pr-7 text-[13px] font-bold outline-none ${active ? 'text-white' : 'text-ink-soft'}`
    : 'h-12 w-full appearance-none rounded-xl bg-[#f2f4f3] pl-9 pr-8 text-[13.5px] font-bold text-ink outline-none focus:ring-2 focus:ring-brand/30';
  return (
    <div className={`relative flex-shrink-0 ${chip ? `h-[38px] rounded-full ${active ? 'bg-brand' : 'border-[1.5px] border-[#e2e8ea] bg-white'}` : ''}`}>
      <MapPin className={`pointer-events-none absolute top-1/2 h-[14px] w-[14px] -translate-y-1/2 ${chip ? 'left-3' : 'left-3.5'} ${chip && active ? 'text-white' : 'text-brand'}`} strokeWidth={2.2} />
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={t('drivers.filters.basedIn')} className={`select-own-arrow ${selectCls}`}>
        <option value="">{t('drivers.chips.anyLocation')}</option>
        {options.map((option) => (
          <option key={option.slug} value={option.slug}>{option.name} ({option.count})</option>
        ))}
      </select>
      <ChevronDown className={`pointer-events-none absolute right-2.5 top-1/2 h-[13px] w-[13px] -translate-y-1/2 ${chip && active ? 'text-white' : 'text-muted-soft'}`} strokeWidth={2.4} />
    </div>
  );
};

const Section = ({ label, children }) => (
  <div>
    <div className="text-[12px] font-extrabold uppercase tracking-[0.05em] text-muted-soft">{label}</div>
    {children}
  </div>
);

const DriverFilterSheet = ({ filters, set, townOptions, count, onReset, onClose }) => {
  const { t } = useI18n();
  const togglePerk = (perk) =>
    set({ perks: filters.perks.includes(perk) ? filters.perks.filter((p) => p !== perk) : [...filters.perks, perk] });
  const toggleLicense = (value) => set({ licenseTypes: withLicenseToggled(filters.licenseTypes, value) });
  const priceActive = (min, max) => (filters.minPrice || '') === min && (filters.maxPrice || '') === max;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center">
      <div className="absolute inset-0 bg-ink/45" onClick={onClose} aria-hidden="true" />
      <div className="relative flex max-h-[88vh] w-full max-w-[480px] flex-col rounded-t-[26px] bg-white shadow-drawer">
        <div className="grid place-items-center pt-2.5">
          <div className="h-1.5 w-11 rounded-full bg-[#e2e8ea]" />
        </div>
        <div className="flex items-center justify-between px-[18px] py-3">
          <b className="text-[18px] text-ink">{t('drivers.filters.title')}</b>
          <button type="button" onClick={onReset} className="text-[13px] font-bold text-brand-dark">{t('drivers.filters.clearAll')}</button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-[18px] pb-3.5">
          <Section label={t('drivers.filters.basedIn')}>
            <div className="mt-2.5">
              <TownSelect value={filters.town} options={townOptions} onChange={(town) => set({ town })} />
            </div>
          </Section>

          <Section label={t('drivers.filters.whatMatters')}>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {PERKS.map((perk) => {
                const on = filters.perks.includes(perk);
                return (
                  <button
                    key={perk}
                    type="button"
                    onClick={() => togglePerk(perk)}
                    className={`rounded-full px-[15px] py-2.5 text-[13px] font-bold transition ${on ? 'border-[1.5px] border-brand bg-brand-tint text-brand-dark' : 'bg-[#f2f4f3] text-muted'}`}
                  >
                    {perkLabel(perk, t)}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section label={t('drivers.filters.verifiedLicence')}>
            <div className="mt-2.5 flex flex-col gap-2">
              {LICENSE_OPTIONS.map((o) => {
                const on = filters.licenseTypes.includes(o.value);
                const badge = getLicenseBadge(o.value);
                const Icon = badge?.icon;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => toggleLicense(o.value)}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-bold transition ${on ? 'bg-brand text-white' : 'bg-[#f2f4f3] text-muted'}`}
                  >
                    {Icon ? (
                      <span className={`inline-flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full ${on ? 'bg-white/20' : badge.badgeClass}`}>
                        <Icon className={`h-3.5 w-3.5 ${on ? 'text-white' : badge.iconClass}`} strokeWidth={2.4} />
                      </span>
                    ) : null}
                    {licenseOptionLabel(o, t)}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section label={t('drivers.filters.avgPrice')}>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {PRICE_PRESETS.map((b) => {
                const on = priceActive(b.min, b.max);
                return (
                  <button
                    key={b.label}
                    type="button"
                    onClick={() => set({ minPrice: b.min, maxPrice: b.max })}
                    className={`rounded-full px-[15px] py-2.5 text-[13px] font-bold transition ${on ? 'border-[1.5px] border-brand bg-brand-tint text-brand-dark' : 'bg-[#f2f4f3] text-muted'}`}
                  >
                    {optionLabel(b.label, t)}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section label={t('drivers.filters.minRating')}>
            <div className="mt-2.5 flex gap-2">
              {RATING_OPTIONS.map((o) => {
                const on = (filters.minReview || '') === o.value;
                return (
                  <button key={o.label} type="button" onClick={() => set({ minReview: o.value })} className={`flex-1 rounded-xl py-2.5 text-[13px] font-bold transition ${on ? 'bg-brand text-white' : 'bg-[#f2f4f3] text-muted'}`}>
                    {optionLabel(o.label, t)}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section label={t('drivers.filters.experience')}>
            <div className="mt-2.5 flex gap-2">
              {EXPERIENCE_OPTIONS.map((o) => {
                const on = (filters.minExperience || '') === o.value;
                return (
                  <button key={o.label} type="button" onClick={() => set({ minExperience: o.value })} className={`flex-1 rounded-xl py-2.5 text-[13px] font-bold transition ${on ? 'bg-brand text-white' : 'bg-[#f2f4f3] text-muted'}`}>
                    {optionLabel(o.label, t)}
                  </button>
                );
              })}
            </div>
          </Section>

          <Section label={t('drivers.filters.sortBy')}>
            <div className="mt-1 flex flex-col">
              {SORT_OPTIONS.map((o, i) => {
                const on = (filters.sort || 'recommended') === o.value;
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => set({ sort: o.value })}
                    className={`flex items-center justify-between py-[13px] text-left ${i < SORT_OPTIONS.length - 1 ? 'border-b border-hairline' : ''}`}
                  >
                    <span className={`text-[14px] ${on ? 'font-bold text-ink' : 'font-semibold text-ink-soft'}`}>{optionLabel(o.label, t)}</span>
                    {on ? (
                      <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-brand">
                        <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </Section>
        </div>
        <div className="flex gap-2.5 border-t border-hairline px-[18px] pb-6 pt-3.5">
          <button type="button" onClick={onReset} className="flex-shrink-0 rounded-[14px] border-[1.5px] border-[#e2e8ea] px-5 py-[14px] text-[14px] font-bold text-ink">
            {t('drivers.filters.reset')}
          </button>
          <button type="button" onClick={onClose} className="flex-1 rounded-[14px] bg-brand py-[14px] text-[15px] font-extrabold text-white transition hover:bg-brand-dark">
            {t('drivers.filters.show', { count })}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DriversDirectory;
