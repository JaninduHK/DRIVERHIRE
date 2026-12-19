import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, RotateCcw, Wallet } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  fetchAdminTripCommissions,
  fetchCommissionLedger,
  fetchCommissionPayments,
  reviewCommissionPayment,
  updateTripCommission,
} from '../../services/adminApi.js';
import { downloadCsv } from '../../lib/csv.js';
import { formatDateTime, tagClass } from './adminFormatters.js';
import { bookingPaymentPath, ledgerCsvRows, money, paymentLabel, stateLabel } from './commissionFormat.js';
import { DriverName, HeldRow, LedgerTable, OpenRow, SlipRow, TripLine } from './tripCommissionRows.jsx';
import { field, plain } from './commissionStyles.js';

const sum = (trips, key = 'totalDue') => trips.reduce((total, trip) => total + (trip[key] || 0), 0);
const matches = (term, values) => !term || values.some((value) => String(value || '').toLowerCase().includes(term));
const tripMatches = (term) => (trip) =>
  matches(term, [trip.driver?.name, trip.driver?.email, trip.travellerName, trip.route, trip.datesLabel, trip.bookingId]);

const Empty = ({ children }) => (
  <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 px-5 text-center text-sm text-muted">
    <Wallet className="h-9 w-9 text-muted-soft" />
    <p>{children}</p>
  </div>
);

const Tile = ({ label, value, hint, tone = 'text-ink' }) => (
  <div className="rounded-[14px] bg-surface p-4 shadow-card">
    <p className="text-[11px] font-extrabold uppercase tracking-wide text-muted-soft">{label}</p>
    <p className={`mt-1 text-xl font-extrabold ${tone}`}>{value}</p>
    <p className="mt-0.5 text-[11.5px] text-muted-soft">{hint}</p>
  </div>
);

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const FIRST_MONTH = '2027-01';
const currentMonth = () => {
  const month = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 7);
  return month < FIRST_MONTH ? FIRST_MONTH : month;
};

const MonthBar = ({ label, month, onChange, onExport, disabled }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-3">
    <label className="flex items-center gap-2 text-[12px] font-bold text-muted">
      {label}
      <input type="month" min={FIRST_MONTH} value={month} onChange={(event) => onChange(event.target.value || currentMonth())} className={field} />
    </label>
    <button type="button" onClick={onExport} disabled={disabled} className={plain}><Download className="h-4 w-4" /> Export CSV</button>
  </div>
);

const Figure = ({ label, value }) => <span>{label} <b className="text-ink">{value}</b></span>;

/** Loads one month at a time, and again after `version` changes. */
const useMonth = (fetcher, month, version) => {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    let current = true;
    setState((prev) => ({ ...prev, error: '' }));
    fetcher(month)
      .then((data) => current && setState({ data, error: '' }))
      .catch((error) => current && setState({ data: null, error: error.message || 'Unable to load.' }));
    return () => {
      current = false;
    };
  }, [fetcher, month, version]);
  return state;
};

const AllTrips = ({ term, version }) => {
  const navigate = useNavigate();
  const [month, setMonth] = useState(currentMonth);
  const [state, setState] = useState('');
  const { data, error } = useMonth(fetchCommissionLedger, month, version);
  const found = (data?.rows || []).filter((row) => matches(term, [row.driver?.name, row.driver?.email, row.travellerName, row.route, row.datesLabel, row.bookingId]));
  const states = [...new Set(found.map((row) => row.state))];
  const rows = state && states.includes(state) ? found.filter((row) => row.state === state) : found;
  const total = (...keys) => money(found.filter((row) => keys.includes(row.state)).reduce((acc, row) => acc + row.total, 0));
  return (
    <>
      <MonthBar label="Trips starting in" month={month} onChange={setMonth} disabled={!rows.length} onExport={() => downloadCsv(`commission-trips-${month}`, ledgerCsvRows(rows))} />
      {found.length ? (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-hairline px-5 py-3 text-[12.5px] text-muted">
            <Figure label="Received" value={total('paid')} />
            <Figure label="Slips to check" value={total('submitted')} />
            <Figure label="Unpaid" value={total('open', 'overdue')} />
            <Figure label="On hold" value={total('held')} />
            <Figure label="Waived" value={total('waived')} />
            <Figure label="Not started" value={total('upcoming')} />
          </div>
          <div className="flex flex-wrap gap-2 border-b border-hairline px-5 py-3">
            {['', ...states].map((id) => (
              <button key={id} type="button" aria-pressed={state === id} onClick={() => setState(id)} className={tagClass(state === id ? 'blue' : 'grey')}>
                {id ? stateLabel(id) : 'All'} {id ? found.filter((row) => row.state === id).length : found.length}
              </button>
            ))}
          </div>
          <LedgerTable rows={rows} onOpen={(row) => navigate(bookingPaymentPath(row.bookingId), { state: { from: '/admin?section=payments' } })} />
        </>
      ) : <Empty>{error || (data ? 'No trips start in this month.' : 'Loading trips…')}</Empty>}
    </>
  );
};

const AllPayments = ({ term, version, busy, onReview }) => {
  const [month, setMonth] = useState(currentMonth);
  const { data, error } = useMonth(fetchCommissionPayments, month, version);
  const payments = (data?.payments || []).filter((p) => matches(term, [p.ref, p.note, p.driver?.name, p.driver?.email]) || p.trips.some(tripMatches(term)));
  const total = (status) => money(payments.filter((p) => p.status === status).reduce((acc, p) => acc + p.amount, 0));
  const csv = () =>
    downloadCsv(`commission-payments-${month}`, payments.map((p) => ({
      reference: p.ref, received: formatDateTime(p.createdAt), driver: p.driver?.name || '', driverEmail: p.driver?.email || '', amount: p.amount.toFixed(2),
      status: paymentLabel(p), checkedBy: p.reviewedBy || '', checkedOn: p.reviewedAt ? formatDateTime(p.reviewedAt) : '', note: p.note,
      trips: p.trips.map((t) => `${t.bookingDeleted ? 'Deleted booking' : t.travellerName} (${t.datesLabel}) ${t.paymentAmount.toFixed(2)}`).join('; '), slip: p.slipUrl,
    })));
  return (
    <>
      <MonthBar label="Sent in" month={month} onChange={setMonth} disabled={!payments.length} onExport={csv} />
      {payments.length ? (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-1 border-b border-hairline px-5 py-3 text-[12.5px] text-muted">
            <Figure label="Received" value={total('approved')} />
            <Figure label="To check" value={total('submitted')} />
            <Figure label="Sent back" value={total('rejected')} />
          </div>
          {payments.map((payment) => <SlipRow key={payment.id} payment={payment} busy={busy} onReview={onReview} />)}
        </>
      ) : <Empty>{error || (data ? 'No payments in this month.' : 'Loading payments…')}</Empty>}
    </>
  );
};

// Commission for trips starting from 2027: slips to check, unpaid trips, and
// trips cancelled after they started, which wait for a decision here.
const TripPaymentsPanel = ({ searchTerm = '', onChanged }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('review');
  const [version, setVersion] = useState(0);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await fetchAdminTripCommissions());
    } catch (err) {
      setError(err.message || 'Unable to load trip commission.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const run = async (action) => {
    setBusy(true);
    try {
      const result = await action();
      toast.success(result?.message || 'Saved.');
    } catch (err) {
      toast.error(err.message || 'Unable to save.');
    } finally {
      await load();
      setVersion((value) => value + 1);
      onChanged?.();
      setBusy(false);
    }
  };
  const review = (payment, decision, note) => run(() => reviewCommissionPayment(payment.id, { decision, note }));
  const update = (trip, payload) => run(() => updateTripCommission(trip.id, payload));

  const term = searchTerm.trim().toLowerCase();
  const lists = useMemo(() => {
    if (!data) return null;
    const bySearch = tripMatches(term);
    const slips = data.payments.filter((p) => matches(term, [p.driver?.name, p.driver?.email]) || p.trips.some(bySearch));
    return {
      review: slips.filter((p) => p.status === 'submitted'),
      open: data.open.filter(bySearch),
      held: data.held.filter(bySearch),
      pending: data.neverAccepted.filter(bySearch),
    };
  }, [data, term]);

  if (!lists) {
    return (
      <div className="flex min-h-[200px] flex-col items-center justify-center gap-4 text-sm text-muted">
        {error || 'Loading trip commission…'}
        {error ? <button type="button" onClick={load} className={plain}><RotateCcw className="h-4 w-4" /> Try again</button> : null}
      </div>
    );
  }

  const overdue = data.open.filter((trip) => trip.overdue);
  const waiting = data.payments.filter((payment) => payment.status === 'submitted');
  const tabs = [
    ['review', 'Slips to check', lists.review.length, 'amber'],
    ['open', 'Unpaid', lists.open.length, 'red'],
    ['held', 'On hold', lists.held.length, 'blue'],
    ['pending', 'Never accepted', lists.pending.length, 'amber'],
    ['trips', 'All trips', null, 'green'],
    ['payments', 'Payments', null, 'green'],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Slips to check" value={money(sum(waiting, 'amount'))} hint={count(waiting.length, 'slip')} tone="text-amber-600 dark:text-amber-400" />
        <Tile label="Overdue" value={money(sum(overdue))} hint={`${count(overdue.length, 'trip')}, late charges included`} tone="text-rose-600 dark:text-rose-300" />
        <Tile label="Not due yet" value={money(sum(data.open) - sum(overdue))} hint={count(data.open.length - overdue.length, 'trip')} />
        <Tile label="On hold" value={money(sum(data.held, 'amount'))} hint={`${count(data.held.length, 'cancelled trip')} to decide`} />
      </div>

      <div className="rounded-[18px] bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
          <div className="flex flex-wrap gap-2">
            {tabs.map(([id, label, n, tone]) => (
              <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id} className={tagClass(tab === id ? tone : 'grey')}>
                {label}{n == null ? '' : ` ${n}`}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => { load(); setVersion((value) => value + 1); }} className="rounded-lg border border-line px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-muted transition hover:border-brand hover:text-brand-dark">Refresh</button>
        </div>
        {error ? <p className="px-5 py-3 text-sm font-semibold text-rose-600">{error}</p> : null}

        {tab === 'review' ? (
          lists.review.length
            ? lists.review.map((payment) => <SlipRow key={payment.id} payment={payment} busy={busy} onReview={review} />)
            : <Empty>No payment slips to check.</Empty>
        ) : null}
        {tab === 'open' ? (
          lists.open.length
            ? lists.open.map((trip) => <OpenRow key={trip.id} trip={trip} busy={busy} onUpdate={update} />)
            : <Empty>No unpaid trips. Trips appear here on the day they start.</Empty>
        ) : null}
        {tab === 'held' ? (
          lists.held.length
            ? lists.held.map((trip) => <HeldRow key={trip.id} trip={trip} busy={busy} onUpdate={update} />)
            : <Empty>Nothing on hold. A trip cancelled after it started waits here until you decide what to charge.</Empty>
        ) : null}
        {tab === 'pending' ? (
          lists.pending.length ? (
            <>
              <p className="border-b border-hairline px-5 py-3 text-[12.5px] text-muted">
                These trips have reached their start date, but the driver never accepted the booking, so no commission is charged. Check whether the trip went ahead, then confirm or cancel the booking.
              </p>
              {lists.pending.map((trip) => (
                <div key={trip.bookingId} className="flex items-center justify-between gap-3 border-b border-hairline px-5 py-4 last:border-b-0">
                  <div className="space-y-1"><DriverName driver={trip.driver} /><TripLine trip={trip} /></div>
                  <b className="text-[15px] text-ink">{money(trip.amount)}</b>
                </div>
              ))}
            </>
          ) : <Empty>No unaccepted bookings have reached their start date.</Empty>
        ) : null}
        {tab === 'trips' ? <AllTrips term={term} version={version} /> : null}
        {tab === 'payments' ? <AllPayments term={term} version={version} busy={busy} onReview={review} /> : null}
      </div>
    </div>
  );
};

export default TripPaymentsPanel;
