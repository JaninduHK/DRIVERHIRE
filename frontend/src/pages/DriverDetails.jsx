import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from '../i18n/router.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { translateFeature, translateLicenseType } from '../i18n/labels.js';
import { useLoaderData } from 'react-router';
import {
  Car,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Loader2,
  MessageSquare,
  Share2,
  Shield,
  Star,
  MapPin,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchDriverProfile } from '../services/driverDirectoryApi.js';
import { startConversation as startChatConversation } from '../services/chatApi.js';
import { getStoredToken, redirectToSsoLogin } from '../services/authToken.js';
import { Avatar } from '../components/dashboard/primitives.jsx';
import ReviewPhotos from '../components/ReviewPhotos.jsx';
import ReviewsSection from '../components/ReviewsSection.jsx';
import { useAggregatedDriverReviews } from '../hooks/useAggregatedDriverReviews.js';
import { LicenseIconBadge, LicenseTypeChip } from '../components/LicenseBadge.jsx';
import { SERVICE_AREAS, guessLocationName } from '../constants/locations.js';
import { CredentialsCard } from '../components/DriverCredentials.jsx';

const formatCurrency = (value) => (!Number.isFinite(value) ? '$0' : `$${value.toLocaleString('en-US')}`);
const DriverDetails = () => {
  const { t } = useI18n();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  // Seeded by the route loader so the profile, vehicles and reviews are in the SSR HTML.
  const loaderData = useLoaderData();
  const [state, setState] = useState(
    loaderData?.driver
      ? { loading: false, error: '', data: { driver: loaderData.driver, vehicles: loaderData.vehicles || [] } }
      : { loading: true, error: '', data: null },
  );
  const [tab, setTab] = useState('about');
  const [creatingConversation, setCreatingConversation] = useState(false);

  const loadProfile = useCallback(async () => {
    if (!id) {
      setState({ loading: false, error: t('driver.missingId'), data: null });
      return;
    }
    setState((prev) => ({ ...prev, loading: prev.data ? false : true, error: '' }));
    try {
      const response = await fetchDriverProfile(id);
      setState({ loading: false, error: '', data: response });
    } catch (error) {
      setState((prev) => ({ loading: false, error: prev.data ? '' : (error?.message || t('driver.loadError')), data: prev.data }));
    }
  }, [id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const driver = state.data?.driver;
  const vehicles = useMemo(() => state.data?.vehicles || [], [state.data]);
  const reviews = useAggregatedDriverReviews(
    loaderData?.driver?.id || id,
    loaderData?.reviews ? { reviews: loaderData.reviews, meta: loaderData.reviewMeta } : undefined,
  );

  const [reviewFilters, setReviewFilters] = useState({ rating: 'all', sort: 'recent' });

  // Driver reviews are aggregated across the driver's vehicles in memory, so the
  // filtering the vehicle page does server-side happens here instead.
  const reviewProps = useMemo(() => {
    const all = Array.isArray(reviews.reviews) ? reviews.reviews : [];
    const counts = reviews.meta?.counts || [0, 0, 0, 0, 0];
    const dateOf = (r) => new Date(r.reviewDate || r.publishedAt || r.visitedStartDate || r.createdAt || 0).getTime();

    let list = all;
    if (reviewFilters.rating !== 'all') {
      const wanted = Number(reviewFilters.rating);
      list = list.filter((r) => Math.round(Number(r.rating) || 0) === wanted);
    }
    list = [...list].sort((a, b) => {
      if (reviewFilters.sort === 'ratingDesc') return (b.rating || 0) - (a.rating || 0);
      if (reviewFilters.sort === 'ratingAsc') return (a.rating || 0) - (b.rating || 0);
      if (reviewFilters.sort === 'oldest') return dateOf(a) - dateOf(b);
      return dateOf(b) - dateOf(a);
    });

    return {
      reviews: list,
      // total stays the unfiltered count, matching the vehicle page's header.
      reviewMeta: { total: reviews.meta?.total ?? all.length },
      reviewsLoading: reviews.loading,
      reviewsError: reviews.error,
      averageRatingLabel:
        typeof reviews.meta?.averageRating === 'number' ? reviews.meta.averageRating.toFixed(1) : '—',
      ratingCounts: counts,
      ratingOptions: [
        { value: 'all', label: t('driver.reviewsAll'), count: reviews.meta?.total ?? all.length },
        ...[5, 4, 3, 2, 1].map((v) => ({ value: String(v), label: `${v}★`, count: counts[v - 1] ?? 0 })),
      ],
      reviewFilters,
      handleReviewRatingFilter: (value) =>
        setReviewFilters((prev) => (prev.rating === value ? prev : { ...prev, rating: value })),
      handleReviewSortChange: (value) =>
        setReviewFilters((prev) => (prev.sort === value ? prev : { ...prev, sort: value })),
      handleReviewReload: reviews.reload,
      firstName: driver?.name ? driver.name.split(' ')[0] : t('driver.thisDriver'),
    };
  }, [reviews, reviewFilters, driver, t]);

  useEffect(() => {
    if (!driver || location.hash !== '#reviews') return undefined;
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    const targetId = isDesktop ? 'd-reviews' : 'm-reviews';
    if (!isDesktop) setTab('reviews');
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [driver, location.hash]);

  if (state.loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 bg-canvas font-sans text-sm text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-brand" /> {t('driver.loading')}
      </div>
    );
  }
  if (state.error || !driver) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-canvas px-5 font-sans">
        <div className="w-full max-w-[420px] rounded-[20px] bg-white p-8 text-center shadow-card">
          <p className="text-[16px] font-extrabold text-ink">{t('driver.unavailable')}</p>
          <p className="mt-2 text-sm text-muted">{state.error || t('driver.notFound')}</p>
          <div className="mt-5 flex justify-center gap-2.5">
            <button type="button" onClick={loadProfile} className="rounded-full border border-[#e2e8ea] px-4 py-2 text-sm font-bold text-ink">{t('driver.retry')}</button>
            <Link to="/drivers" className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-white">{t('driver.allDrivers')}</Link>
          </div>
        </div>
      </div>
    );
  }

  // The driver's approved cover photo, else a vehicle photo.
  const cover = driver.coverPhoto || driver.featuredVehicle?.image || vehicles[0]?.image || null;
  // Shown beside the rating only when the "Based in …" line below won't already say it.
  const cityLabel = guessLocationName(driver.address) ? null : driver.location?.label || driver.address || t('driver.sriLanka');
  const perks = (driver.badges?.length ? driver.badges : vehicles[0]?.features || []).map((label) => translateFeature(label, t));
  const primaryVehicle = vehicles[0] || null;
  const lowestRate = vehicles.reduce((min, v) => (typeof v.pricePerDay === 'number' ? Math.min(min, v.pricePerDay) : min), Infinity);
  const rateLabel = Number.isFinite(lowestRate) ? formatCurrency(lowestRate) : null;
  const ratingLabel = driver.reviewScore ? driver.reviewScore.toFixed(1) : null;
  const expYears = Math.max(0, Math.round(Number(driver.experienceYears) || 0));

  const goBook = () => navigate(primaryVehicle ? `/vehicles/${primaryVehicle.id}` : '/vehicles');

  // Start (or reuse) a conversation with this driver and open the traveller inbox.
  const goMessage = async () => {
    const driverId = driver?.id || id;
    if (!driverId) {
      toast.error(t('driver.missingInfo'));
      return;
    }
    const token = getStoredToken();
    if (!token) {
      redirectToSsoLogin(`/drivers/${driverId}`);
      return;
    }
    if (creatingConversation) return;
    setCreatingConversation(true);
    try {
      const response = await startChatConversation({ driverId });
      const conversationId = response?.conversation?.id;
      toast.success(t('driver.chatReady'));
      navigate('/dashboard', { state: { openTab: 'messages', conversationId: conversationId || null } });
    } catch (err) {
      const message = err?.message || t('driver.chatError');
      toast.error(message);
      if (message.toLowerCase().includes('sign in') || message.toLowerCase().includes('auth')) {
        redirectToSsoLogin(`/drivers/${driverId}`);
      }
    } finally {
      setCreatingConversation(false);
    }
  };

  const shared = { driver, vehicles, reviewProps, cover, cityLabel, perks, primaryVehicle, rateLabel, ratingLabel, expYears, tab, setTab, goBook, goMessage, creatingConversation, navigate };

  return (
    <div className="bg-[#eef1f4] font-sans text-ink">
      <MobileProfile {...shared} />
      <DesktopProfile {...shared} />
    </div>
  );
};

// ---------------- MOBILE ----------------
// "Based in Negombo · Also available in Kandy, Sigiriya" under the name.
const AreasLine = ({ driver }) => {
  const { t } = useI18n();
  const town = guessLocationName(driver.address);
  const areas = (driver.serviceAreas || []).map((slug) => SERVICE_AREAS.find((area) => area.slug === slug)?.name).filter(Boolean);
  if (!town && !areas.length) return null;
  return (
    <p className="mt-2 flex items-start gap-1.5 text-[12.5px] font-semibold text-muted-soft">
      <MapPin className="mt-[2px] h-3.5 w-3.5 flex-shrink-0 text-brand" />
      <span>
        {town ? t('driver.basedIn', { town }) : null}
        {town && areas.length ? ' · ' : null}
        {areas.length ? t('driver.alsoAvailableIn', { areas: areas.join(', ') }) : null}
      </span>
    </p>
  );
};

const MobileProfile = ({ driver, vehicles, reviewProps, cover, cityLabel, perks, rateLabel, ratingLabel, expYears, tab, setTab, goBook, goMessage, creatingConversation, navigate }) => {
  const { t } = useI18n();
  const scrollTo = (section) => {
    setTab(section);
    document.getElementById(`m-${section}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const vehicleCount = driver.vehicleCount ?? vehicles.length;
  return (
    <div className="min-h-screen bg-canvas pb-[84px] lg:hidden">
      {/* Cover */}
      <div className="relative h-[230px] w-full">
        {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-ink" />}
        <div className="absolute inset-0 bg-gradient-to-b from-ink/50 via-transparent to-ink/35" />
        <div className="absolute inset-x-3.5 top-3.5 flex justify-between">
          <button type="button" onClick={() => navigate(-1)} aria-label={t('driver.back')} className="grid h-[38px] w-[38px] place-items-center rounded-xl bg-ink/55 text-white backdrop-blur">
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
          </button>
          <div className="flex gap-2">
            <button type="button" aria-label={t('driver.save')} className="grid h-[38px] w-[38px] place-items-center rounded-xl bg-ink/55 text-white"><Heart className="h-4 w-4" /></button>
            <button type="button" aria-label={t('driver.share')} className="grid h-[38px] w-[38px] place-items-center rounded-xl bg-ink/55 text-white"><Share2 className="h-4 w-4" /></button>
          </div>
        </div>
      </div>

      {/* Identity */}
      <div className="relative -mt-[26px] rounded-t-[26px] bg-white px-[18px] pb-[18px]">
        <div className="-mt-[30px] flex items-center gap-3 pt-[14px]">
          <div className="flex-shrink-0 rounded-full border-4 border-white">
            {driver.profilePhoto ? (
              <img src={driver.profilePhoto} alt={driver.name} className="h-[76px] w-[76px] rounded-full object-cover" />
            ) : (
              <Avatar name={driver.name} className="h-[76px] w-[76px] rounded-full text-2xl" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            {/* The verified tick sits inline after the last word, so it stays beside the
                name even when a long name wraps onto two lines. */}
            <h1 className="min-w-0 text-[25px] font-extrabold leading-[1.15] tracking-tight text-ink">
              {driver.name}
              {driver.licenseType ? (
                <span className="ml-2 inline-flex align-middle">
                  <LicenseIconBadge licenseType={driver.licenseType} className="h-6 w-6 p-1.5" />
                </span>
              ) : null}
            </h1>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2.5 text-[13.5px] font-semibold text-muted">
          {ratingLabel ? (
            <>
              <span className="flex items-center gap-1.5">
                <Star className="h-3.5 w-3.5" fill="#f5b400" stroke="none" />
                <b className="text-ink">{ratingLabel}</b>
                <span>({driver.reviewCount ?? 0})</span>
              </span>
              {driver.licenseType || cityLabel ? <span className="h-1 w-1 rounded-full bg-[#cfd8dd]" /> : null}
              {driver.licenseType ? <LicenseTypeChip licenseType={driver.licenseType} className="!mt-0" /> : cityLabel ? <span>{cityLabel}</span> : null}
            </>
          ) : (
            <>
              <span className="text-muted-soft">{t('driver.noReviews')}</span>
              {driver.licenseType || cityLabel ? <span className="h-1 w-1 rounded-full bg-[#cfd8dd]" /> : null}
              {driver.licenseType ? <LicenseTypeChip licenseType={driver.licenseType} className="!mt-0" /> : cityLabel ? <span>{cityLabel}</span> : null}
            </>
          )}
        </div>
        <AreasLine driver={driver} />
        <div className="mt-4 grid grid-cols-3 gap-2">
          <StatTile value={expYears ? t('driver.years', { count: expYears }) : t('driver.new')} label={t('driver.stats.guiding')} />
          <StatTile value={ratingLabel || '—'} label={t('driver.stats.rating')} />
          <StatTile value={vehicleCount} label={t('driver.stats.vehicles', { count: vehicleCount })} />
        </div>
      </div>

      {/* Tabs */}
      <div className="sticky top-0 z-10 flex border-b border-hairline bg-white px-[18px]">
        {['about', 'vehicles', 'reviews'].map((section) => (
          <button key={section} type="button" onClick={() => scrollTo(section)} className={`flex-1 py-[13px] text-center text-[13.5px] ${tab === section ? 'border-b-[2.5px] border-brand font-extrabold text-ink' : 'font-semibold text-muted-soft'}`}>
            {t(`driver.tabs.${section}`)}
          </button>
        ))}
      </div>

      <div className="px-[18px] pb-5 pt-4">
        {/* About */}
        <div id="m-about">
          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-ink-soft">{driver.description || t('driver.noBio')}</p>
          <CredentialsCard credentials={driver.credentials} className="mt-4" />
          {perks.length > 0 ? (
            <>
              <SectionLabel className="mt-5">{t('driver.everyTripIncludes')}</SectionLabel>
              <div className="mt-3 flex flex-col gap-2.5">
                {perks.map((p) => <PerkRow key={p}>{p}</PerkRow>)}
              </div>
            </>
          ) : null}
        </div>

        {/* Vehicles */}
        <div id="m-vehicles">
          {vehicles.length > 0 ? (
            <>
              <SectionLabel className="mt-6">{t('driver.vehiclesHeading', { count: vehicles.length })}</SectionLabel>
              <div className="mt-2.5 flex flex-col gap-2.5">
                {vehicles.map((v) => (
                  <Link key={v.id} to={`/vehicles/${v.id}`} className="flex items-center gap-3 rounded-[18px] bg-white p-2.5 shadow-card">
                    {v.image ? (
                      <img src={v.image} alt={v.model} className="h-[72px] w-[92px] flex-shrink-0 rounded-xl object-cover" />
                    ) : (
                      <div className="grid h-[72px] w-[92px] flex-shrink-0 place-items-center rounded-xl bg-[#eef1f0] text-muted-soft"><Car className="h-6 w-6" /></div>
                    )}
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[14.5px] text-ink">{v.model}</b>
                      <div className="text-[12px] text-muted-soft">{[v.year, v.seats ? t('driver.seats', { count: v.seats }) : null].filter(Boolean).join(' · ')}</div>
                      <div className="mt-1 text-[13px] font-extrabold text-ink">{formatCurrency(v.pricePerDay)} <span className="text-[11.5px] font-semibold text-muted-soft">{t('driver.perDay')}</span></div>
                    </div>
                    <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-soft" />
                  </Link>
                ))}
              </div>
            </>
          ) : null}
        </div>

        {/* Reviews */}
        <div id="m-reviews">
          <SectionLabel className="mt-6">{t('driver.tabs.reviews')}</SectionLabel>
          <div className="mt-2.5">
            <ReviewsSection {...reviewProps} />
          </div>
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto flex max-w-[480px] items-center gap-2.5 border-t border-hairline bg-white px-4 pb-4 pt-3 shadow-[0_-8px_24px_rgba(15,31,45,0.06)]">
        <div className="flex-shrink-0">
          <div className="text-[16px] font-extrabold text-ink">{rateLabel || '—'}<span className="text-[11.5px] font-semibold text-muted-soft">{t('driver.perDayShort')}</span></div>
          <div className="text-[11px] text-muted-soft">{t('driver.from')}</div>
        </div>
        <button type="button" onClick={goMessage} disabled={creatingConversation} aria-label={t('driver.message')} className="grid h-[46px] w-[46px] flex-shrink-0 place-items-center rounded-[14px] border-[1.5px] border-[#e2e8ea] disabled:opacity-60">
          {creatingConversation ? (
            <Loader2 className="h-[18px] w-[18px] animate-spin text-muted-soft" />
          ) : (
            <MessageSquare className="h-[18px] w-[18px] text-ink" strokeWidth={1.7} />
          )}
        </button>
        <button type="button" onClick={goBook} className="flex-1 rounded-[14px] bg-brand py-[14px] text-[14.5px] font-bold text-white transition hover:bg-brand-dark">
          {t('driver.requestBooking')}
        </button>
      </div>
    </div>
  );
};

// ---------------- DESKTOP ----------------
const DesktopProfile = ({ driver, vehicles, reviewProps, cover, cityLabel, perks, rateLabel, ratingLabel, expYears, goBook, goMessage, creatingConversation, navigate }) => {
  const { t } = useI18n();
  return (
  <div className="hidden min-h-screen lg:block">
    <div className="relative h-[300px] w-full">
      {cover ? <img src={cover} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-ink" />}
      <div className="absolute inset-0 bg-gradient-to-b from-ink/35 to-transparent" />
      <button type="button" onClick={() => navigate(-1)} className="absolute left-9 top-5 flex items-center gap-2 rounded-xl bg-ink/55 px-4 py-2.5 text-[13.5px] font-bold text-white backdrop-blur">
        <ChevronLeft className="h-[15px] w-[15px]" strokeWidth={2} /> {t('driver.backToDrivers')}
      </button>
    </div>

    <div className="mx-auto max-w-[1180px] px-9 pb-12">
      <div className="relative z-10 grid grid-cols-[1fr_350px] items-start gap-8">
        <div className="-mt-[36px]">
          {/* Name block anchored from the top, just below the cover (the avatar overlaps
              it by 36px), so extra lines grow downwards instead of pushing the name up
              into the cover photo. */}
          <div className="flex items-start gap-[18px]">
            <div className="flex-shrink-0 rounded-full border-[5px] border-white shadow-[0_10px_26px_rgba(15,31,45,0.14)]">
              {driver.profilePhoto ? (
                <img src={driver.profilePhoto} alt={driver.name} className="h-28 w-28 rounded-full object-cover" />
              ) : (
                <Avatar name={driver.name} className="h-28 w-28 rounded-full text-4xl" />
              )}
            </div>
            <div className="pt-[44px]">
              <div className="flex items-center gap-2.5">
                <h1 className="text-[30px] font-extrabold tracking-tight text-ink">{driver.name}</h1>
                <LicenseIconBadge licenseType={driver.licenseType} className="h-7 w-7 p-[7px]" />
              </div>
              <div className="mt-2 flex items-center gap-3 text-[14px] font-semibold text-muted">
                {ratingLabel ? (
                  <span className="flex items-center gap-1.5"><Star className="h-3.5 w-3.5" fill="#f5b400" stroke="none" /><b className="text-ink">{ratingLabel}</b> ({t('driver.reviewCount', { count: driver.reviewCount ?? 0 })})</span>
                ) : (
                  <span className="text-muted-soft">{t('driver.noReviews')}</span>
                )}
                {driver.licenseType || cityLabel ? <span className="h-1 w-1 rounded-full bg-[#cfd8dd]" /> : null}
                {driver.licenseType ? <LicenseTypeChip licenseType={driver.licenseType} className="!mt-0" /> : cityLabel ? <span>{cityLabel}</span> : null}
              </div>
              <AreasLine driver={driver} />
            </div>
          </div>

          <div className="mt-[26px] flex gap-[26px] border-b border-hairline">
            <span className="border-b-[2.5px] border-brand pb-3 text-[14.5px] font-extrabold text-ink">{t('driver.tabs.about')}</span>
            <a href="#d-vehicles" className="pb-3 text-[14.5px] font-semibold text-muted-soft">{t('driver.tabs.vehicles')}</a>
            <a href="#d-reviews" className="pb-3 text-[14.5px] font-semibold text-muted-soft">{t('driver.tabs.reviews')}</a>
          </div>

          <p className="mt-[22px] max-w-[640px] whitespace-pre-wrap text-[15px] leading-relaxed text-ink-soft">{driver.description || t('driver.noBio')}</p>
          <CredentialsCard credentials={driver.credentials} className="mt-6" />

          <div className="mt-6 grid grid-cols-3 gap-3">
            <DeskStatCard value={expYears ? t('driver.years', { count: expYears }) : t('driver.new')} label={t('driver.stats.guidingExperience')} />
            <DeskStatCard value={ratingLabel ? `${ratingLabel} / 5` : '—'} label={t('driver.stats.travellerRating')} />
            <DeskStatCard value={driver.vehicleCount ?? vehicles.length} label={t('driver.stats.availableVehicles')} />
          </div>

          {perks.length > 0 ? (
            <>
              <h3 className="mt-8 text-[17px] font-extrabold text-ink">{t('driver.everyTripIncludes')}</h3>
              <div className="mt-3.5 grid max-w-[640px] grid-cols-2 gap-x-6 gap-y-3">
                {perks.map((p) => <PerkRow key={p}>{p}</PerkRow>)}
              </div>
            </>
          ) : null}

          <div id="d-vehicles" />
          {vehicles.length > 0 ? (
            <>
              <h3 className="mt-8 text-[17px] font-extrabold text-ink">{t('driver.vehiclesHeading', { count: vehicles.length })}</h3>
              <div className="mt-3.5 grid grid-cols-2 gap-4">
                {vehicles.map((v) => (
                  <div key={v.id} className="flex items-center gap-4 rounded-[18px] border border-[#eef1f0] bg-white p-3.5">
                    {v.image ? (
                      <img src={v.image} alt={v.model} className="h-[104px] w-[150px] flex-shrink-0 rounded-[14px] object-cover" />
                    ) : (
                      <div className="grid h-[104px] w-[150px] flex-shrink-0 place-items-center rounded-[14px] bg-[#eef1f0] text-muted-soft"><Car className="h-8 w-8" /></div>
                    )}
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[16px] text-ink">{v.model}</b>
                      <div className="text-[13px] text-muted-soft">{[v.year, v.seats ? t('driver.seats', { count: v.seats }) : null].filter(Boolean).join(' · ')}</div>
                      <div className="mt-2 text-[15px] font-extrabold text-ink">{formatCurrency(v.pricePerDay)} <span className="text-[12px] font-semibold text-muted-soft">{t('driver.perDay')}</span></div>
                    </div>
                    <Link to={`/vehicles/${v.id}`} className="flex-shrink-0 rounded-full border-[1.5px] border-[#e2e8ea] px-4 py-2.5 text-[13px] font-bold text-ink transition hover:border-muted-soft">{t('driver.view')}</Link>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          <div id="d-reviews" />
          <h3 className="mt-8 text-[17px] font-extrabold text-ink">{t('driver.tabs.reviews')}</h3>
          <div className="mt-3.5">
            <ReviewsSection {...reviewProps} />
          </div>
        </div>

        {/* Sticky booking card */}
        <div className="sticky top-6 pt-[26px]">
          <div className="rounded-[18px] border border-[#e7ebe9] bg-white p-[22px] shadow-[0_18px_40px_-18px_rgba(15,31,45,0.25)]">
            <div className="flex items-baseline gap-1.5">
              <b className="text-[26px] text-ink">{rateLabel || '—'}</b>
              <span className="text-[13.5px] font-semibold text-muted-soft">{t('driver.perDayAllIn')}</span>
            </div>
            <p className="mt-1.5 text-[12.5px] text-muted-soft">{t('driver.noBookingFee')}</p>
            <button type="button" onClick={goBook} className="mt-4 w-full rounded-[14px] bg-brand py-[14px] text-[15px] font-extrabold text-white transition hover:bg-brand-dark">
              {t('driver.requestBooking')}
            </button>
            <button type="button" onClick={goMessage} disabled={creatingConversation} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-[#e2e8ea] py-[13px] text-[14px] font-bold text-ink transition hover:border-muted-soft disabled:opacity-60">
              {creatingConversation ? (
                <><Loader2 className="h-4 w-4 animate-spin text-muted-soft" /> {t('driver.starting')}</>
              ) : (
                <><MessageSquare className="h-4 w-4" strokeWidth={1.7} /> {t('driver.messageName', { name: driver.name.split(' ')[0] })}</>
              )}
            </button>
            <div className="mt-4 flex flex-col gap-2.5 border-t border-hairline pt-3.5 text-[12.5px] font-semibold text-muted">
              <span className="flex items-center gap-2.5"><Shield className="h-[15px] w-[15px] text-brand" /> {driver.licenseType ? t('driver.licenseVerified', { license: translateLicenseType(driver.licenseType, t) }) : t('driver.identityVerified')}</span>
              <span className="flex items-center gap-2.5"><Clock className="h-[15px] w-[15px] text-brand" /> {t('driver.repliesWithinDay')}</span>
              <span className="flex items-center gap-2.5"><Check className="h-[15px] w-[15px] text-brand" strokeWidth={2.5} /> {t('driver.freeCancellation')}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  );
};

// ---------------- Shared bits ----------------
const StatTile = ({ value, label }) => (
  <div className="rounded-[14px] bg-canvas px-2.5 py-3 text-center">
    <div className="text-[16px] font-extrabold text-ink">{value}</div>
    <div className="mt-0.5 text-[10.5px] font-bold uppercase tracking-wide text-muted-soft">{label}</div>
  </div>
);

const DeskStatCard = ({ value, label }) => (
  <div className="rounded-2xl bg-canvas p-4">
    <div className="text-[22px] font-extrabold text-ink">{value}</div>
    <div className="mt-1 text-[12px] font-bold uppercase tracking-wide text-muted-soft">{label}</div>
  </div>
);

const SectionLabel = ({ children, className = '' }) => (
  <div className={`text-[12px] font-extrabold uppercase tracking-[0.05em] text-muted-soft ${className}`}>{children}</div>
);

const PerkRow = ({ children }) => (
  <div className="flex items-center gap-2.5 text-[13.5px] font-semibold text-ink lg:text-[14px]">
    <span className="grid h-[18px] w-[18px] flex-shrink-0 place-items-center rounded-full border-[2px] border-brand">
      <Check className="h-2.5 w-2.5 text-brand" strokeWidth={3.5} />
    </span>
    {children}
  </div>
);

export default DriverDetails;
