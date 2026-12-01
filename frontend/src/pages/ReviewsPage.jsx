import { useEffect, useMemo, useRef, useState } from 'react';
import { useLoaderData, useSearchParams } from 'react-router';
import { ArrowRight, Camera, ChevronLeft, ChevronRight, Loader2, SlidersHorizontal, X } from 'lucide-react';
import { Link } from '../i18n/router.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { fetchPublicReviews } from '../services/reviewApi.js';
import { SITE_URL } from '../../app/lib/seo.js';

const PAGE_SIZE = 12;

const Stars = ({ rating, size = 15 }) => (
  <span className="inline-flex gap-[2px]" aria-hidden="true">
    {Array.from({ length: 5 }).map((_, i) => (
      <svg key={i} width={size} height={size} viewBox="0 0 20 20" fill={i < Math.round(rating) ? '#f5b400' : '#e3e8e5'}>
        <path d="M10 1.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L10 14.6l-5.2 2.9 1-5.8L1.5 7.6l5.9-.8z" />
      </svg>
    ))}
  </span>
);

const AVATAR_TONES = ['bg-[#e7ddfb] text-[#6b3fc0]', 'bg-[#dff3e8] text-[#0c7a44]', 'bg-[#fde9c9] text-[#a86a15]', 'bg-[#dcebfb] text-[#1d5fa8]', 'bg-[#fbdfe6] text-[#b23050]'];
const toneFor = (name = '') => AVATAR_TONES[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TONES.length];

/** Review text cut to a few lines with Read more / Read less. */
const ReviewText = ({ text }) => {
  const { t } = useI18n();
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [clamped, setClamped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (el && !open) setClamped(el.scrollHeight > el.clientHeight + 2);
  }, [text, open]);
  return (
    <div>
      <p ref={ref} className={`m-0 whitespace-pre-line text-[14.5px] leading-[1.65] text-ink-soft ${open ? '' : 'line-clamp-6'}`}>{text}</p>
      {clamped || open ? (
        <button type="button" onClick={() => setOpen((value) => !value)} className="mt-1.5 text-[13px] font-extrabold text-brand-dark hover:underline">
          {open ? t('chat.brief.readLess') : t('chat.brief.readMore')}
        </button>
      ) : null}
    </div>
  );
};

const ReviewCard = ({ review, onOpenPhoto }) => {
  const { t, formatDate } = useI18n();
  const name = review.travelerName || t('reviews.traveller');
  const when = review.reviewDate || review.publishedAt || review.createdAt;
  const trip = review.visitedStartDate ? formatDate(review.visitedStartDate, { month: 'short', year: 'numeric' }) : '';
  const images = Array.isArray(review.images) ? review.images : [];
  return (
    <article className="mb-5 break-inside-avoid rounded-[20px] border border-[#e5ebe8] bg-white p-5 shadow-[0_2px_10px_rgba(15,31,45,0.03)] sm:p-6">
      <header className="flex items-start gap-3">
        <span className={`grid h-10 w-10 flex-none place-items-center rounded-xl text-[15px] font-extrabold ${toneFor(name)}`} aria-hidden="true">
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 truncate text-[14.5px] font-extrabold text-ink">{name}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] font-semibold text-muted-soft">
            <Stars rating={review.rating} size={14} />
            <span className="sr-only">{t('reviews.page.ratingLabel', { rating: review.rating })}</span>
            {when ? <time dateTime={new Date(when).toISOString()}>{formatDate(when)}</time> : null}
          </div>
        </div>
      </header>

      {review.title ? <p className="m-0 mt-4 text-[15px] font-extrabold leading-snug text-ink">{review.title}</p> : null}
      <div className={review.title ? 'mt-1.5' : 'mt-4'}>
        <ReviewText text={review.comment} />
      </div>

      {images.length ? (
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          {images.slice(0, 4).map((src, index) => (
            <button
              key={src}
              type="button"
              onClick={() => onOpenPhoto(images, index, name)}
              className="relative aspect-square overflow-hidden rounded-xl bg-[#eef1f0]"
              aria-label={t('reviews.page.photo', { n: index + 1, name })}
            >
              <img src={src} alt={t('reviews.page.photo', { n: index + 1, name })} loading="lazy" className="h-full w-full object-cover transition hover:scale-105" />
              {index === 3 && images.length > 4 ? (
                <span className="absolute inset-0 grid place-items-center bg-ink/55 text-[15px] font-extrabold text-white">+{images.length - 4}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      {review.driver ? (
        <footer className="mt-5 flex items-center gap-3 border-t border-[#f0f3f2] pt-4">
          {review.driver.profilePhoto ? (
            <img src={review.driver.profilePhoto} alt="" loading="lazy" className="h-9 w-9 flex-none rounded-full object-cover" />
          ) : (
            <span className="grid h-9 w-9 flex-none place-items-center rounded-full bg-brand-tint text-[13px] font-extrabold text-brand-dark">
              {review.driver.name.charAt(0)}
            </span>
          )}
          <div className="min-w-0 flex-1 text-[12.5px] leading-snug">
            <div className="text-muted-soft">{t('reviews.page.driver')}</div>
            <Link to={`/drivers/${review.driver.id}`} className="font-extrabold text-ink hover:text-brand-dark">
              {review.driver.name}
            </Link>
            {review.vehicle?.model ? <span className="text-muted-soft"> · {review.vehicle.model}</span> : null}
          </div>
          {trip ? <span className="flex-none rounded-full bg-canvas px-2.5 py-1 text-[11.5px] font-bold text-ink-soft">{t('reviews.page.trip', { date: trip })}</span> : null}
        </footer>
      ) : null}
    </article>
  );
};

const PhotoViewer = ({ viewer, onClose, onMove }) => {
  const { t } = useI18n();
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') onMove(1);
      if (event.key === 'ArrowLeft') onMove(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onMove]);
  const { images, index, name } = viewer;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4" onClick={onClose} role="dialog" aria-modal="true">
      <button type="button" onClick={onClose} aria-label={t('reviews.page.close')} className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25">
        <X className="h-5 w-5" />
      </button>
      {images.length > 1 ? (
        <>
          <button type="button" onClick={(event) => { event.stopPropagation(); onMove(-1); }} aria-label="‹" className="absolute left-3 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={(event) => { event.stopPropagation(); onMove(1); }} aria-label="›" className="absolute right-3 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25">
            <ChevronRight className="h-5 w-5" />
          </button>
        </>
      ) : null}
      <img
        src={images[index]}
        alt={t('reviews.page.photo', { n: index + 1, name })}
        className="max-h-[85vh] max-w-full rounded-xl object-contain"
        onClick={(event) => event.stopPropagation()}
      />
      <span className="absolute bottom-5 text-[13px] font-bold text-white/80">{index + 1} / {images.length}</span>
    </div>
  );
};

const ReviewsPage = () => {
  const { t, formatNumber } = useI18n();
  const { filters, data } = useLoaderData();
  const [, setSearchParams] = useSearchParams();
  const [items, setItems] = useState(data?.reviews || []);
  const [page, setPage] = useState(data?.page || 1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [viewer, setViewer] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // New filters come back through the route loader: start the list again.
  useEffect(() => {
    setItems(data?.reviews || []);
    setPage(data?.page || 1);
  }, [data]);

  const summary = data?.summary || { count: 0, average: 0, breakdown: {}, withPhotos: 0 };
  const total = data?.total || 0;
  const drivers = data?.drivers || [];
  const hasMore = items.length < total;
  const anyFilter = Boolean(filters.rating || filters.photos || filters.driver || filters.sort !== 'newest');

  const queryFor = (next) => {
    const merged = { ...filters, page: 1, ...next };
    const params = new URLSearchParams();
    if (merged.rating) params.set('rating', merged.rating);
    if (merged.photos) params.set('photos', '1');
    if (merged.driver) params.set('driver', merged.driver);
    if (merged.sort && merged.sort !== 'newest') params.set('sort', merged.sort);
    if (merged.page > 1) params.set('page', merged.page);
    return params;
  };
  const applyFilters = (next) => setSearchParams(queryFor(next), { preventScrollReset: true });

  const loadMore = async (event) => {
    event.preventDefault();
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const result = await fetchPublicReviews({
        rating: filters.rating,
        photos: filters.photos ? 1 : '',
        driver: filters.driver,
        sort: filters.sort === 'newest' ? '' : filters.sort,
        page: next,
        limit: PAGE_SIZE,
      });
      setItems((current) => {
        const seen = new Set(current.map((review) => review.id));
        return [...current, ...(result.reviews || []).filter((review) => !seen.has(review.id))];
      });
      setPage(next);
    } catch {
      // The button stays, so the traveller can simply try again.
    } finally {
      setLoadingMore(false);
    }
  };

  const average = summary.average ? (Math.floor(summary.average * 10) / 10).toFixed(1) : '–';
  const countLabel = summary.count >= 100 ? `${formatNumber(Math.floor(summary.count / 100) * 100)}+` : formatNumber(summary.count);

  const schema = useMemo(
    () => [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Car with Driver LK', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: t('reviews.page.eyebrow'), item: `${SITE_URL}/reviews` },
        ],
      },
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: t('reviews.page.title'),
        url: `${SITE_URL}/reviews`,
        description: t('reviews.page.lead'),
      },
    ],
    [t]
  );

  const selectCls = 'h-11 w-full rounded-xl border-[1.5px] border-[#e2e8ea] bg-white px-3 text-[13.5px] font-semibold text-ink focus:border-brand focus:outline-none';

  return (
    <div className="bg-white font-sans text-ink">
      {schema.map((entry, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }} />
      ))}

      {/* Header with the rating summary */}
      <section className="border-b border-[#e6f0ea] bg-gradient-to-b from-[#f1f9f4] to-white">
        <div className="mx-auto grid max-w-[1200px] items-center gap-8 px-[clamp(18px,4vw,40px)] pb-[clamp(30px,4vw,52px)] pt-[clamp(30px,4vw,60px)] lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14">
          <div>
            <p className="text-[12.5px] font-extrabold uppercase tracking-[.1em] text-brand-dark">{t('reviews.page.eyebrow')}</p>
            <h1 className="mt-3 text-[clamp(30px,4.4vw,48px)] font-extrabold leading-[1.08] tracking-[-.03em]">{t('reviews.page.title')}</h1>
            <p className="mt-4 max-w-[560px] text-[clamp(15px,1.3vw,17px)] leading-[1.6] text-muted">{t('reviews.page.lead')}</p>
          </div>

          <div className="rounded-[24px] border border-[#e5ebe8] bg-white p-[clamp(20px,2.4vw,28px)] shadow-[0_28px_60px_-32px_rgba(15,31,45,.28)]">
            <div className="flex items-center gap-5">
              <div className="text-center">
                <div className="text-[52px] font-extrabold leading-none tracking-[-.03em]">{average}</div>
                <div className="mt-2"><Stars rating={summary.average || 5} size={16} /></div>
              </div>
              <div className="min-w-0 border-l border-[#eef2f0] pl-5">
                <div className="text-[15px] font-extrabold">{t('reviews.page.basedOn', { count: countLabel })}</div>
                <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-muted-soft">
                  <Camera className="h-4 w-4" /> {t('reviews.page.withPhotos', { count: formatNumber(summary.withPhotos || 0) })}
                </div>
              </div>
            </div>
            <ul className="m-0 mt-5 grid list-none gap-1.5 p-0">
              {[5, 4, 3, 2, 1].map((stars) => {
                const value = summary.breakdown?.[stars] || 0;
                const width = summary.count ? Math.max(value ? 2 : 0, Math.round((value / summary.count) * 100)) : 0;
                const active = Number(filters.rating) === stars;
                return (
                  <li key={stars}>
                    <button
                      type="button"
                      disabled={!value}
                      onClick={() => applyFilters({ rating: active ? '' : stars })}
                      className={`grid w-full grid-cols-[52px_minmax(0,1fr)_48px] items-center gap-3 rounded-lg px-1.5 py-1 text-left text-[12.5px] font-bold transition enabled:hover:bg-canvas disabled:cursor-default ${active ? 'bg-brand-tint' : ''}`}
                      aria-pressed={active}
                    >
                      <span className="text-ink-soft">{t('reviews.page.stars', { count: stars })}</span>
                      <span className="h-2 overflow-hidden rounded-full bg-[#eef2f0]">
                        <span className="block h-full rounded-full bg-[#f5b400]" style={{ width: `${width}%` }} />
                      </span>
                      <span className="text-right text-muted-soft">{formatNumber(value)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Filters and reviews */}
      <section className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,40px)] py-[clamp(26px,3vw,40px)]">
        <div className="mb-6 flex items-center justify-between gap-3 lg:hidden">
          <button type="button" onClick={() => setFiltersOpen((value) => !value)} className="inline-flex h-11 items-center gap-2 rounded-xl border-[1.5px] border-[#e2e8ea] px-4 text-[13.5px] font-bold text-ink">
            <SlidersHorizontal className="h-4 w-4" /> {t('reviews.page.filters')}
          </button>
          <span className="text-[13px] font-semibold text-muted-soft">{t('reviews.page.showing', { shown: formatNumber(items.length), total: formatNumber(total) })}</span>
        </div>

        <div className={`${filtersOpen ? 'grid' : 'hidden'} mb-7 gap-3 rounded-[18px] border border-[#e5ebe8] bg-[#f9fbfa] p-4 sm:grid-cols-2 lg:grid lg:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end lg:gap-4`}>
          <div>
            <span className="mb-1.5 block text-[12px] font-extrabold text-ink-soft">{t('reviews.page.rating')}</span>
            <div className="flex flex-wrap gap-1.5">
              {['', 5, 4, 3].map((value) => {
                const active = String(filters.rating || '') === String(value);
                return (
                  <button
                    key={value || 'all'}
                    type="button"
                    onClick={() => applyFilters({ rating: value })}
                    aria-pressed={active}
                    className={`h-11 rounded-xl border-[1.5px] px-3.5 text-[13px] font-bold transition ${active ? 'border-brand bg-brand-tint text-brand-dark' : 'border-[#e2e8ea] bg-white text-ink-soft hover:border-muted-soft'}`}
                  >
                    {value ? `${value} ★` : t('reviews.page.allRatings')}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => applyFilters({ photos: !filters.photos })}
                aria-pressed={filters.photos}
                className={`inline-flex h-11 items-center gap-1.5 rounded-xl border-[1.5px] px-3.5 text-[13px] font-bold transition ${filters.photos ? 'border-brand bg-brand-tint text-brand-dark' : 'border-[#e2e8ea] bg-white text-ink-soft hover:border-muted-soft'}`}
              >
                <Camera className="h-4 w-4" /> {t('reviews.page.photosOnly')}
              </button>
            </div>
          </div>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-extrabold text-ink-soft">{t('reviews.page.driverFilter')}</span>
            <select value={filters.driver} onChange={(event) => applyFilters({ driver: event.target.value })} className={selectCls}>
              <option value="">{t('reviews.page.allDrivers')}</option>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>{driver.name} ({formatNumber(driver.count)})</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12px] font-extrabold text-ink-soft">{t('reviews.page.sort')}</span>
            <select value={filters.sort} onChange={(event) => applyFilters({ sort: event.target.value })} className={selectCls}>
              <option value="newest">{t('reviews.page.sortNewest')}</option>
              <option value="oldest">{t('reviews.page.sortOldest')}</option>
              <option value="highest">{t('reviews.page.sortHighest')}</option>
              <option value="lowest">{t('reviews.page.sortLowest')}</option>
            </select>
          </label>
          <div className="flex items-center gap-3 lg:pb-3">
            {anyFilter ? (
              <button type="button" onClick={() => setSearchParams(new URLSearchParams(), { preventScrollReset: true })} className="text-[13px] font-extrabold text-brand-dark hover:underline">
                {t('reviews.page.reset')}
              </button>
            ) : null}
            <span className="hidden whitespace-nowrap text-[13px] font-semibold text-muted-soft lg:inline">
              {t('reviews.page.showing', { shown: formatNumber(items.length), total: formatNumber(total) })}
            </span>
          </div>
        </div>

        {data === null ? (
          <p className="rounded-[18px] border border-[#e5ebe8] bg-white p-8 text-center text-[14px] text-muted">{t('reviews.page.error')}</p>
        ) : items.length === 0 ? (
          <div className="rounded-[18px] border border-[#e5ebe8] bg-white p-10 text-center">
            <p className="m-0 text-[15px] font-bold text-ink">{t('reviews.page.empty')}</p>
            <button type="button" onClick={() => setSearchParams(new URLSearchParams(), { preventScrollReset: true })} className="mt-3 text-[13.5px] font-extrabold text-brand-dark hover:underline">
              {t('reviews.page.reset')}
            </button>
          </div>
        ) : (
          <div className="columns-1 gap-5 md:columns-2 lg:columns-3">
            {items.map((review) => (
              <ReviewCard key={review.id} review={review} onOpenPhoto={(images, index, name) => setViewer({ images, index, name })} />
            ))}
          </div>
        )}

        {hasMore ? (
          <div className="mt-4 flex flex-col items-center gap-2">
            {/* A real link, so crawlers can reach the next page; in the browser it appends in place. */}
            <a
              href={`?${queryFor({ page: page + 1 }).toString()}`}
              onClick={loadMore}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-[13px] border-[1.5px] border-[#dde4e1] bg-white px-7 text-[14.5px] font-bold text-ink transition hover:border-brand"
            >
              {loadingMore ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {loadingMore ? t('reviews.page.loading') : t('reviews.page.loadMore')}
            </a>
            <span className="text-[12.5px] font-semibold text-muted-soft">
              {t('reviews.page.showing', { shown: formatNumber(items.length), total: formatNumber(total) })}
            </span>
          </div>
        ) : null}
      </section>

      {/* Call to action */}
      <section className="mx-auto max-w-[1200px] px-[clamp(18px,4vw,40px)] pb-[clamp(44px,5vw,78px)]">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[24px] bg-ink px-[clamp(22px,4vw,48px)] py-[clamp(26px,4vw,44px)] text-white md:flex-row md:items-center">
          <div>
            <h2 className="m-0 text-[clamp(22px,2.6vw,30px)] font-extrabold tracking-[-.02em]">{t('reviews.page.ctaTitle')}</h2>
            <p className="m-0 mt-2 max-w-[560px] text-[15px] leading-[1.6] text-white/70">{t('reviews.page.ctaBody')}</p>
          </div>
          <Link to="/get-quotes" className="inline-flex flex-none items-center gap-2 rounded-[13px] bg-brand px-6 py-[14px] text-[15px] font-bold text-white transition hover:bg-brand-dark">
            {t('home.hero.getQuotes')} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {viewer ? (
        <PhotoViewer
          viewer={viewer}
          onClose={() => setViewer(null)}
          onMove={(step) => setViewer((current) => current && { ...current, index: (current.index + step + current.images.length) % current.images.length })}
        />
      ) : null}
    </div>
  );
};

export default ReviewsPage;
