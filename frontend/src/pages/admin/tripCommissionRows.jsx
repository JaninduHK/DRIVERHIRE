import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Paperclip, RotateCcw, XCircle } from 'lucide-react';
import { formatDateTime, tagClass } from './adminFormatters.js';
import { COMMISSION_STATES, bookingPaymentPath, dueLabel, money, paymentLabel, stateLabel } from './commissionFormat.js';
import { field, green, plain, red } from './commissionStyles.js';

export const StateTag = ({ state }) => (state ? <span className={`whitespace-nowrap ${tagClass(COMMISSION_STATES[state]?.[1])}`}>{stateLabel(state) || state}</span> : null);

export const DriverName = ({ driver }) =>
  driver ? (
    <div className="min-w-0">
      <Link to={`/admin/drivers/${driver.id}`} className="font-bold text-ink hover:underline">{driver.name}</Link>
      <div className="truncate text-[12px] font-semibold text-muted-soft">{[driver.email, driver.contactNumber].filter(Boolean).join(' · ')}</div>
    </div>
  ) : (
    <b className="text-ink">Deleted driver</b>
  );

export const TripLine = ({ trip }) => (
  <div className="text-[12.5px] text-muted">
    {trip.bookingDeleted || !trip.bookingId
      ? <b className="text-ink">Deleted booking</b>
      : <Link to={bookingPaymentPath(trip.bookingId)} className="font-bold text-ink hover:underline">{trip.travellerName}</Link>}
    {' · '}{trip.datesLabel}{trip.route ? ` · ${trip.route}` : ''}
  </div>
);

const PaymentTag = ({ payment }) => <span className={tagClass({ submitted: 'blue', approved: 'green', rejected: 'red' }[payment.status])}>{paymentLabel(payment)}</span>;

export const SlipRow = ({ payment, busy, onReview }) => {
  const [note, setNote] = useState('');
  const waiting = payment.status === 'submitted';
  const manual = payment.source === 'manual';
  const changed = payment.trips.filter((trip) => waiting && (trip.bookingStatus !== 'confirmed' || Math.abs(trip.bookingAmount - trip.amount) > 0.009));
  return (
    <div className="border-b border-hairline px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <DriverName driver={payment.driver} />
        <div className="text-right">
          <div className="text-[17px] font-extrabold text-brand-dark">{money(payment.amount)}</div>
          <div className="text-[11.5px] text-muted-soft">{payment.ref} · {formatDateTime(payment.createdAt)}</div>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        {payment.trips.map((trip) => (
          <div key={trip.id} className="flex items-baseline justify-between gap-3">
            <TripLine trip={trip} />
            <span className="flex-shrink-0 text-[12.5px] font-bold text-ink">
              {money(trip.paymentAmount)}
              {waiting && trip.lateFee + trip.lateInterest > 0 ? <span className="font-semibold text-rose-600"> (late {money(trip.lateFee + trip.lateInterest)})</span> : null}
            </span>
          </div>
        ))}
      </div>
      {changed.length ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[12px] font-semibold text-amber-700 dark:bg-amber-400/10 dark:text-amber-300">
          Changed since the slip was sent: {changed.map((trip) => `${trip.travellerName} is now ${trip.bookingStatus}, commission ${money(trip.bookingAmount)}`).join('; ')}.
        </p>
      ) : null}
      {waiting ? null : (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px] text-muted">
          <PaymentTag payment={payment} />
          {payment.reviewedAt ? <span>{payment.reviewedBy ? `by ${payment.reviewedBy}, ` : ''}{formatDateTime(payment.reviewedAt)}</span> : null}
          {payment.note ? <span className="font-semibold">{manual ? payment.note : `Note to driver: ${payment.note}`}</span> : null}
        </div>
      )}
      {payment.slipUrl ? <a href={payment.slipUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-brand-dark hover:underline">
        <Paperclip className="h-3.5 w-3.5" /> View payment slip
      </a> : null}
      {payment.status !== 'rejected' && !manual ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {waiting ? (
            <button type="button" disabled={busy} onClick={() => onReview(payment, 'approve', '')} className={green}>
              <CheckCircle2 className="h-4 w-4" /> Confirm payment
            </button>
          ) : null}
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Reason (sent to the driver)" aria-label="Reason for not accepting the slip" className={`${field} min-w-[220px] flex-1`} />
          <button type="button" disabled={busy || !note.trim()} onClick={() => onReview(payment, 'reject', note.trim())} className={red}>
            <XCircle className="h-4 w-4" /> {waiting ? 'Reject slip' : 'Undo and reject'}
          </button>
        </div>
      ) : null}
    </div>
  );
};

export const OpenRow = ({ trip, busy, onUpdate }) => {
  const [note, setNote] = useState('');
  const who = trip.driver?.name || 'this driver';
  return (
    <div className="border-b border-hairline px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <DriverName driver={trip.driver} />
          <TripLine trip={trip} />
          <div className={`text-[12px] font-bold ${trip.overdue ? 'text-rose-600 dark:text-rose-300' : 'text-muted-soft'}`}>
            {trip.overdue ? 'Overdue, was due' : 'Due by'} {dueLabel(trip.dueAt)}
          </div>
          {trip.rejectionNote ? <div className="text-[12px] font-semibold text-amber-700 dark:text-amber-300">Last slip sent back: {trip.rejectionNote}</div> : null}
        </div>
        <div className="text-right">
          <div className="text-[15px] font-extrabold text-ink">{money(trip.totalDue)}</div>
          {trip.lateFee + trip.lateInterest > 0 ? <div className="text-[11px] font-bold text-rose-600">incl. late {money(trip.lateFee + trip.lateInterest)}</div> : null}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="How it was paid, or why it is waived" aria-label="Note for the payment record" className={`${field} min-w-[220px] flex-1`} />
        <button
          type="button"
          disabled={busy || !note.trim()}
          title={note.trim() ? undefined : 'Write how it was paid first'}
          className={green}
          onClick={() => window.confirm(`Record ${money(trip.totalDue)} from ${who} as paid without a slip?`) && onUpdate(trip, { action: 'mark-paid', note: note.trim() })}
        >
          Mark as paid
        </button>
        <button
          type="button"
          disabled={busy}
          className={plain}
          onClick={() => window.confirm(`Waive ${money(trip.totalDue)}? ${who} will not have to pay for this trip.`) && onUpdate(trip, { action: 'waive', note: note.trim() })}
        >
          Waive
        </button>
      </div>
    </div>
  );
};

export const HeldRow = ({ trip, busy, onUpdate }) => {
  const [amount, setAmount] = useState(String(trip.amount || ''));
  const value = Number(amount);
  return (
    <div className="border-b border-hairline px-5 py-4 last:border-b-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <DriverName driver={trip.driver} />
          <TripLine trip={trip} />
        </div>
        <div className="text-right text-[12px] text-muted-soft">
          Full trip price {money(trip.gross)}
          <div>Full commission <b className="text-ink">{money(trip.amount)}</b></div>
        </div>
      </div>
      <p className="mt-2 text-[12.5px] text-muted">
        Cancelled {trip.cancelledAt ? formatDateTime(trip.cancelledAt) : 'after it started'}
        {trip.cancelledBy ? ` by ${trip.cancelledBy}` : ''}.{trip.cancellationReason ? ` Reason: ${trip.cancellationReason}` : ''}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-[12px] font-bold text-muted">
          Commission to charge (US$)
          <input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} className={`${field} w-28`} />
        </label>
        <button
          type="button"
          disabled={busy || !(value > 0)}
          className={green}
          onClick={() => window.confirm(`Ask ${trip.driver?.name || 'the driver'} to pay ${money(value)} for this trip?`) && onUpdate(trip, { action: 'charge', amount: value })}
        >
          Charge this amount
        </button>
        <button type="button" disabled={busy} className={plain} onClick={() => window.confirm('Charge no commission for this trip?') && onUpdate(trip, { action: 'waive' })}>
          No commission
        </button>
      </div>
    </div>
  );
};

/** Undo for a trip that was waived, or marked as paid without a slip. */
export const ReopenButton = ({ trip, busy, onUpdate }) => (
  <button type="button" disabled={busy} className={plain} onClick={() => window.confirm(`Ask ${trip.driver?.name || 'the driver'} to pay for this trip again?`) && onUpdate(trip, { action: 'reopen' })}>
    <RotateCcw className="h-3.5 w-3.5" /> Reopen
  </button>
);

export const CommissionHistory = ({ history }) =>
  history?.length ? (
    <ol className="space-y-3">
      {history.map((entry, index) => (
        <li key={`${entry.at}-${index}`} className="flex items-start justify-between gap-4 text-[12.5px]">
          <div>
            <p className="font-bold text-ink">{entry.label}{entry.amount != null ? <span className="font-semibold text-muted"> · {money(entry.amount)}</span> : null}</p>
            {entry.note ? <p className="text-muted">{entry.note}</p> : null}
          </div>
          <p className="flex-shrink-0 text-right text-[11.5px] text-muted-soft">{formatDateTime(entry.at)}<br />{entry.by || 'System'}</p>
        </li>
      ))}
    </ol>
  ) : <p className="text-sm text-muted">No history yet.</p>;

// Every booking whose trip starts in the month, whatever its state.
export const LedgerTable = ({ rows, onOpen, showDriver = true }) => (
  <div className="overflow-x-auto">
    <table className="w-full min-w-[860px] text-left text-[12.5px]">
      <thead>
        <tr className="border-b border-hairline text-[11px] font-extrabold uppercase tracking-wide text-muted-soft">
          <th className="px-5 py-3">Trip</th>
          {showDriver ? <th className="px-3 py-3">Driver</th> : null}
          <th className="px-3 py-3">Booking</th>
          <th className="px-3 py-3 text-right">Trip price</th>
          <th className="px-3 py-3 text-right">Commission</th>
          <th className="px-3 py-3">Status</th>
          <th className="px-5 py-3">Date</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const deleted = row.bookingStatus === 'deleted';
          return (
            <tr key={row.bookingId || `${row.startDate}-${row.driver?.id}`} className={`border-b border-hairline align-top last:border-b-0 ${deleted ? '' : 'cursor-pointer hover:bg-canvas'}`} onClick={deleted ? undefined : () => onOpen(row)}>
              <td className="px-5 py-3">
                {deleted ? <b className="text-ink">Deleted booking</b> : (
                  <button type="button" className="text-left font-bold text-ink hover:underline" onClick={(event) => { event.stopPropagation(); onOpen(row); }}>{row.travellerName}</button>
                )}
                <div className="text-muted">{row.datesLabel}</div>
              </td>
              {showDriver ? <td className="px-3 py-3 font-semibold text-muted">{row.driver?.name || 'Deleted driver'}</td> : null}
              <td className="px-3 py-3 capitalize text-muted">{row.bookingStatus}</td>
              <td className="px-3 py-3 text-right text-muted">{money(row.gross)}</td>
              <td className="px-3 py-3 text-right font-extrabold text-ink">
                {money(row.total)}
                {row.lateCharges > 0 ? <div className="text-[11px] font-bold text-rose-600">incl. late {money(row.lateCharges)}</div> : null}
              </td>
              <td className="px-3 py-3">
                <StateTag state={row.state} />
                {row.attention ? <p className="mt-1 max-w-[230px] text-[11.5px] font-semibold text-amber-700 dark:text-amber-300">{row.attention}</p> : null}
              </td>
              <td className="px-5 py-3 text-muted">
                {row.state === 'paid' && row.paidAt ? `Paid ${formatDateTime(row.paidAt)}${row.paymentSource === 'manual' ? ', no slip' : ''}` : ['open', 'overdue'].includes(row.state) ? `Due ${dueLabel(row.dueAt)}` : ''}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
