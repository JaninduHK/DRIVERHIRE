import { useEffect } from 'react';
import { X, Calendar, MapPin, Plane, User2, Mail, Phone, Car, Star } from 'lucide-react';
import { OfferInclusionList } from './OfferInclusions.jsx';
import { useI18n } from '../i18n/I18nProvider.jsx';

const fmtDate = (value, intl = 'en-US') => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? '—'
    : d.toLocaleDateString(intl, { day: 'numeric', month: 'short', year: 'numeric' });
};

const STATUS_STYLES = {
  confirmed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-slate-50 text-slate-600 border-slate-200',
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
};

/**
 * Full booking details, shown as a bottom sheet on mobile and a centered card on desktop.
 * Accepts either a driver-bookings shape (booking.vehicle.model) or the chat-linked shape
 * (booking.vehicleModel); every field is optional and only rendered when present.
 */
const BookingDetailsModal = ({ booking, onClose }) => {
  const { t, intl } = useI18n();
  useEffect(() => {
    if (!booking) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [booking, onClose]);

  if (!booking) return null;

  const traveler = booking.traveler || {};
  const name = traveler.fullName || booking.travelerName || t('chat.booking.traveller');
  const vehicleModel = booking.vehicleModel || booking.vehicle?.model;
  const stored = (booking.status || 'pending').toLowerCase();
  // "completed" is never stored: a confirmed trip is done once its end date passes.
  const ended = Boolean(booking.endDate) && new Date(booking.endDate).getTime() < Date.now();
  const status = stored === 'confirmed' && ended ? 'completed' : stored;
  const hasRoute = booking.startPoint || booking.endPoint;
  const hasFlight = booking.flightNumber || booking.arrivalTime || booking.departureTime;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-white sm:max-w-lg sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold text-ink">{t('chat.booking.title')}</h2>
            {vehicleModel ? <p className="truncate text-[13px] text-muted">{vehicleModel}</p> : null}
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase ${
                STATUS_STYLES[status] || 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              {(() => {
                const key = `chat.booking.status.${status}`;
                const label = t(key);
                return label === key ? status : label;
              })()}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 place-items-center rounded-full text-muted transition hover:bg-slate-100"
              aria-label={t('chat.close')}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-5 px-5 py-5">
          {booking.review ? (
            <Section title={t('chat.booking.review')}>
              <Review review={booking.review} />
            </Section>
          ) : null}

          <Section title={t('chat.booking.traveller')}>
            <Row icon={User2} label={t('chat.booking.name')} value={name} />
            {traveler.email ? (
              <Row
                icon={Mail}
                label={t('chat.booking.email')}
                value={
                  <a href={`mailto:${traveler.email}`} className="text-brand-dark underline">
                    {traveler.email}
                  </a>
                }
              />
            ) : null}
            {traveler.phoneNumber ? (
              <Row
                icon={Phone}
                label={t('chat.booking.phone')}
                value={
                  <a href={`tel:${traveler.phoneNumber}`} className="text-brand-dark underline">
                    {traveler.phoneNumber}
                  </a>
                }
              />
            ) : null}
          </Section>

          <Section title={t('chat.booking.trip')}>
            <Row icon={Calendar} label={t('chat.booking.dates')} value={`${fmtDate(booking.startDate, intl)} – ${fmtDate(booking.endDate, intl)}`} />
            {booking.totalDays ? (
              <Row icon={Calendar} label={t('chat.booking.days')} value={t('chat.booking.dayCount', { count: booking.totalDays })} />
            ) : null}
            <Row icon={User2} label={t('chat.booking.travellers')} value={booking.passengerSummary || t('chat.booking.notProvided')} />
            {vehicleModel ? <Row icon={Car} label={t('chat.booking.vehicle')} value={vehicleModel} /> : null}
          </Section>

          {hasRoute ? (
            <Section title={t('chat.booking.route')}>
              {booking.startPoint ? <Row icon={MapPin} label={t('chat.booking.startPoint')} value={booking.startPoint} /> : null}
              {booking.endPoint ? <Row icon={MapPin} label={t('chat.booking.endPoint')} value={booking.endPoint} /> : null}
            </Section>
          ) : null}

          {hasFlight ? (
            <Section title={t('chat.booking.flight')}>
              {booking.flightNumber ? <Row icon={Plane} label={t('chat.booking.flightNumber')} value={booking.flightNumber} /> : null}
              {booking.arrivalTime ? <Row icon={Plane} label={t('chat.booking.arrival')} value={booking.arrivalTime} /> : null}
              {booking.departureTime ? <Row icon={Plane} label={t('chat.booking.departure')} value={booking.departureTime} /> : null}
            </Section>
          ) : null}

          {Array.isArray(booking.offerInclusions) ? (
            <Section title={t('chat.booking.included')}>
              <OfferInclusionList inclusions={booking.offerInclusions} className="sm:grid-cols-2" />
            </Section>
          ) : null}

          {booking.specialRequests ? (
            <Section title={t('chat.booking.notes')}>
              <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-ink-soft">
                {booking.specialRequests}
              </p>
            </Section>
          ) : null}
        </div>
      </div>
    </div>
  );
};

function Review({ review }) {
  const { t, intl } = useI18n();
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-0.5" role="img" aria-label={t('chat.booking.reviewStars', { rating: review.rating })}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} className="h-4 w-4" fill={n <= review.rating ? '#f5b042' : '#e2e8ea'} stroke="none" />
          ))}
          <b className="ml-1.5 text-[13.5px] text-ink">{Number(review.rating).toFixed(1)}</b>
        </div>
        {review.submittedAt ? <span className="text-[12px] text-muted-soft">{fmtDate(review.submittedAt, intl)}</span> : null}
      </div>
      {review.title ? <p className="break-words text-[13.5px] font-bold text-ink">{review.title}</p> : null}
      {review.comment ? <p className="whitespace-pre-line break-words text-[13.5px] leading-relaxed text-ink-soft">{review.comment}</p> : null}
      {review.images?.length ? (
        <div className="flex flex-wrap gap-2">
          {review.images.map((url) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              <img src={url} alt={t('chat.booking.reviewPhoto')} loading="lazy" className="h-16 w-16 rounded-xl object-cover" />
            </a>
          ))}
        </div>
      ) : null}
    </>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-muted-soft">{title}</h3>
      <div className="space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/60 p-3.5">{children}</div>
    </div>
  );
}

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0 text-muted-soft" />
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold text-muted-soft">{label}</div>
        <div className="break-words text-[13.5px] font-semibold text-ink">{value}</div>
      </div>
    </div>
  );
}

export default BookingDetailsModal;
