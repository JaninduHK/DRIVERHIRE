import { formatDateTime } from './adminFormatters.js';

export const money = (value) => (Number(value) || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
// The deadline is midnight in Sri Lanka, so the last day to pay is the moment before it.
export const dueLabel = (value) =>
  new Date(new Date(value) - 1).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Colombo' });

// Where a booking's commission stands (backend: commissionLedgerController).
export const COMMISSION_STATES = {
  overdue: ['Overdue', 'red'],
  open: ['Unpaid', 'amber'],
  submitted: ['Slip to check', 'blue'],
  held: ['On hold', 'blue'],
  paid: ['Paid', 'green'],
  waived: ['Waived', 'grey'],
  upcoming: ['Trip not started', 'grey'],
  awaiting_driver: ['Not accepted yet', 'grey'],
  not_accepted: ['Never accepted', 'amber'],
  cancelled: ['Nothing to pay', 'grey'],
  none: ['No commission', 'grey'],
  missing: ['Not billed', 'red'],
};
export const stateLabel = (state) => COMMISSION_STATES[state]?.[0] || '';

export const bookingPaymentPath = (bookingId) => `/admin/bookings/${bookingId}?tab=payment`;

export const paymentLabel = ({ status, source }) =>
  source === 'manual' ? (status === 'approved' ? 'Recorded without slip' : 'Record undone') : { submitted: 'To check', approved: 'Confirmed', rejected: 'Slip sent back' }[status];

export const ledgerCsvRows = (rows) =>
  rows.map((row) => ({
    tripStart: String(row.startDate).slice(0, 10), tripEnd: String(row.endDate).slice(0, 10), bookingId: row.bookingId, traveller: row.travellerName,
    driver: row.driver?.name || '', driverEmail: row.driver?.email || '', route: row.route, bookingStatus: row.bookingStatus,
    tripPrice: row.gross.toFixed(2), commission: row.commission.toFixed(2), lateCharges: row.lateCharges.toFixed(2), total: row.total.toFixed(2),
    commissionStatus: stateLabel(row.state), payBy: row.dueAt ? dueLabel(row.dueAt) : '', paidOn: row.paidAt ? formatDateTime(row.paidAt) : '', attention: row.attention,
  }));
