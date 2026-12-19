import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, ChevronRight, Clock, Loader2, PauseCircle, RefreshCw, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { fetchTripCommissions, submitTripCommissionPayment } from '../../services/driverApi.js';
import { MobileHeader, Sheet } from './mobile.jsx';
import { Avatar } from './primitives.jsx';

const money = (value) =>
  `US$${(Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// The deadline is midnight in Sri Lanka, so the last day to pay is the moment before it.
const dueDay = (value) =>
  new Date(new Date(value).getTime() - 1).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Colombo' });

const TripLine = ({ trip, children, tag }) => (
  <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
    <div className="min-w-0">
      <b className="block truncate text-[14px] text-ink">{trip.travellerName}</b>
      <p className="text-[12.5px] text-muted">{trip.datesLabel} · Trip price {money(trip.gross)}</p>
      {children}
    </div>
    <div className="flex-shrink-0 text-right">
      <b className="text-[15px] text-ink">{money(trip.totalDue)}</b>
      {tag}
    </div>
  </div>
);

const Section = ({ title, hint, children }) => (
  <section className="rounded-[18px] bg-white shadow-card">
    <div className="border-b border-hairline px-5 py-4">
      <h2 className="text-[15px] font-extrabold text-ink">{title}</h2>
      {hint ? <p className="mt-0.5 text-[12.5px] text-muted-soft">{hint}</p> : null}
    </div>
    {children}
  </section>
);

/** Commission per trip: what is due, what is being checked, and paying with one slip. */
const TripCommissionPanel = ({ onMenu, driverName, driverImage, onShowMonthly, onPaid }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const response = await fetchTripCommissions();
      setData(response);
      // Everything due is ticked to start with: paying it all is the usual case.
      setSelected(new Set(response.unpaid.map((trip) => trip.id)));
    } catch (err) {
      setError(err.message || 'Unable to load your commission.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const chosen = (data?.unpaid || []).filter((trip) => selected.has(trip.id));
  const total = chosen.reduce((sum, trip) => sum + trip.totalDue, 0);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !chosen.length) return;
    setUploading(true);
    try {
      const response = await submitTripCommissionPayment(chosen.map((trip) => trip.id), file);
      toast.success(response?.message || 'Payment slip uploaded.');
      onPaid?.();
    } catch (err) {
      toast.error(err.message || 'Unable to upload the slip.');
    } finally {
      setUploading(false);
      load();
    }
  };

  const copy = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Unable to copy');
    }
  };

  const bank = data?.bankDetails;
  const bankRows = [
    ['Account name', bank?.accountName],
    ['Account number', bank?.accountNumber],
    ['Bank', bank?.bankName],
    ['Branch', bank?.branch],
    ['SWIFT / BIC', bank?.swiftCode],
    ['Reference', bank?.referenceNote],
  ].filter(([, value]) => value);

  const monthlyDue = Number(data?.monthlyDue?.total) || 0;
  const monthlyLink = (
    <button
      type="button"
      onClick={() => onShowMonthly?.(data?.monthlyDue?.month)}
      className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-5 py-4 text-left shadow-card transition ${
        monthlyDue > 0 ? 'border border-amber-200 bg-amber-50 text-amber-900 hover:border-amber-300' : 'bg-white text-ink hover:bg-canvas'
      }`}
    >
      <span>
        <b className="block text-[14px]">{monthlyDue > 0 ? `You also owe ${money(monthlyDue)} monthly commission` : 'Monthly commission'}</b>
        <span className="text-[12.5px] opacity-80">For trips that started before 1 January 2027</span>
      </span>
      <ChevronRight className="h-4 w-4 flex-shrink-0" />
    </button>
  );

  const payBox = (
    <Section title="Pay commission" hint="Transfer the total, then upload your bank slip.">
      <div className="px-5 py-5">
        <p className="text-[12px] font-bold uppercase tracking-wide text-muted-soft">
          {chosen.length} trip{chosen.length === 1 ? '' : 's'} selected
        </p>
        <p className="mt-1 text-[28px] font-extrabold tracking-tight text-ink">{money(total)}</p>
        <dl className="mt-4 divide-y divide-hairline rounded-xl border border-hairline">
          {bankRows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-soft">{label}</dt>
                <dd className="truncate text-[13.5px] font-semibold text-ink">{value}</dd>
              </div>
              <button type="button" onClick={() => copy(String(value), label)} className="flex-shrink-0 rounded-lg px-2 py-1 text-[11.5px] font-bold text-brand-dark hover:bg-brand-tint">
                Copy
              </button>
            </div>
          ))}
        </dl>
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFile} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading || !chosen.length}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-brand py-3 text-[13.5px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {uploading ? 'Uploading…' : chosen.length ? 'Upload payment slip' : 'Choose a trip to pay for'}
        </button>
      </div>
    </Section>
  );

  const settledRow = (trip, label, Icon, color) => (
    <li key={trip.id} className="flex px-5 py-3.5">
      <TripLine
        trip={trip}
        tag={<span className={`mt-0.5 flex items-center justify-end gap-1 text-[11.5px] font-bold ${color}`}><Icon className="h-3.5 w-3.5" /> {label}</span>}
      />
    </li>
  );

  let content;
  if (!data && !error) {
    content = (
      <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-muted">
        <Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading your commission…
      </div>
    );
  } else if (error) {
    content = (
      <div className="rounded-[18px] bg-white p-6 text-center text-sm shadow-card">
        <p className="text-[#e11d48]">{error}</p>
        <button type="button" onClick={load} className="mt-3 rounded-full border border-[#e2e8ea] px-4 py-2 text-xs font-bold text-ink hover:border-muted-soft">Try again</button>
      </div>
    );
  } else {
    content = (
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <Section title="To pay" hint="Due by the end of the 3rd day after each trip ends.">
            {data.unpaid.length ? (
              <ul className="divide-y divide-hairline">
                {data.unpaid.map((trip) => (
                  <li key={trip.id}>
                    <label className="flex cursor-pointer items-start gap-3 px-5 py-4 hover:bg-canvas/60">
                      <input type="checkbox" checked={selected.has(trip.id)} onChange={() => toggle(trip.id)} className="mt-1 h-[18px] w-[18px] flex-shrink-0 accent-[#10a35a]" />
                      <TripLine trip={trip}>
                        <p className={`mt-0.5 text-[12.5px] font-bold ${trip.overdue ? 'text-[#e11d48]' : 'text-ink'}`}>
                          {trip.overdue ? `Overdue, was due ${dueDay(trip.dueAt)}` : `Due by ${dueDay(trip.dueAt)}`}
                        </p>
                        {trip.lateFee + trip.lateInterest > 0 ? (
                          <p className="mt-0.5 text-[12px] text-[#9f1239]">
                            Commission {money(trip.amount)} + late fee {money(trip.lateFee)}
                            {trip.lateInterest > 0 ? ` + interest ${money(trip.lateInterest)}` : ''}
                          </p>
                        ) : null}
                        {trip.rejectionNote ? (
                          <p className="mt-1.5 rounded-lg bg-[#fff5f6] px-2.5 py-1.5 text-[12px] text-[#9f1239]"><b>Slip not accepted:</b> {trip.rejectionNote}</p>
                        ) : null}
                      </TripLine>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 px-5 py-6 text-[13px] text-muted">
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-brand" /> Nothing to pay. A trip shows here on its first day.
              </p>
            )}
          </Section>

          {data.inReview.length ? (
            <Section title="Being checked" hint="We received your slip. You don't need to do anything.">
              <ul className="divide-y divide-hairline">{data.inReview.map((trip) => settledRow(trip, 'Slip uploaded', Clock, 'text-amber-700'))}</ul>
            </Section>
          ) : null}
          {data.held.length ? (
            <Section title="On hold" hint="These trips were cancelled after they started. Our team decides if any commission is owed. Don't pay for them yet.">
              <ul className="divide-y divide-hairline">{data.held.map((trip) => settledRow(trip, 'On hold', PauseCircle, 'text-muted'))}</ul>
            </Section>
          ) : null}
          {data.paid.length ? (
            <Section title="Paid">
              <ul className="divide-y divide-hairline">{data.paid.map((trip) => settledRow(trip, 'Paid', CheckCircle2, 'text-brand-dark'))}</ul>
            </Section>
          ) : null}
        </div>
        <aside className="flex min-w-0 flex-col gap-4 lg:gap-6">
          {data.unpaid.length ? payBox : null}
          {monthlyLink}
          <p className="px-1 text-[12px] leading-relaxed text-muted-soft">
            Commission is 8% of the trip price, less any promotional discount. If it isn&apos;t paid in time, your account is frozen and a late fee
            of 50% (minimum US$5) is added.
          </p>
        </aside>
      </div>
    );
  }

  const heading = `${money(data?.totalDue)} due`;
  return (
    <>
      <div className="hidden px-8 pt-8 lg:block">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[12px] font-extrabold uppercase tracking-[0.08em] text-brand-dark">My Earnings</p>
            <h1 className="mt-1 text-[28px] font-extrabold tracking-tight text-ink">Commission{data ? ` · ${heading}` : ''}</h1>
          </div>
          <button type="button" onClick={load} aria-label="Refresh" className="grid h-11 w-11 place-items-center rounded-xl border-[1.5px] border-[#e2e8ea] bg-white text-muted hover:border-muted-soft">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="lg:hidden">
        <MobileHeader
          onMenu={onMenu}
          right={<Avatar name={driverName} image={driverImage} tone="light" className="h-10 w-10 text-[15px]" />}
          eyebrow="MY EARNINGS"
          title={data ? `Commission: ${heading}` : 'Commission'}
        />
      </div>
      {/* One copy of the content, so the file input and ticks are never duplicated. */}
      <Sheet wide>{content}</Sheet>
    </>
  );
};

export default TripCommissionPanel;
