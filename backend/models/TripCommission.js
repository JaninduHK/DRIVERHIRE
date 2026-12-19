import mongoose from 'mongoose';

// Commission for one trip (services/tripCommissionService.js).
export const TRIP_COMMISSION_STATUS = {
  OPEN: 'open', // waiting for the driver to pay
  SUBMITTED: 'submitted', // slip uploaded, waiting for an admin
  PAID: 'paid',
  HELD: 'held', // trip cancelled after it started: an admin decides
  WAIVED: 'waived', // an admin decided nothing is owed
  VOID: 'void', // not billable now: booking postponed, unconfirmed or deleted. Kept for its history.
};

const money = { type: Number, default: 0, min: 0 };

// Everything that happens to a trip's commission, oldest first. `by` is the admin or
// driver who did it; null means the system.
const historySchema = new mongoose.Schema(
  {
    at: { type: Date, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    action: { type: String, required: true },
    amount: { type: Number, default: null },
    note: { type: String, trim: true, maxlength: 600, default: '' },
  },
  { _id: false }
);

const tripCommissionSchema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    gross: money, // what the traveller pays
    amount: money, // commission owed
    // Set when an admin charges a chosen amount for a held trip: booking edits no longer change it.
    amountLocked: { type: Boolean, default: false },
    lateFee: money,
    lateInterest: money,
    dueAt: { type: Date, required: true, index: true },
    status: {
      type: String,
      enum: Object.values(TRIP_COMMISSION_STATUS),
      default: TRIP_COMMISSION_STATUS.OPEN,
      index: true,
    },
    // The slip covering this trip while submitted or paid.
    payment: { type: mongoose.Schema.Types.ObjectId, ref: 'CommissionPayment', default: null },
    paidAt: { type: Date, default: null },
    // An admin ruled on the cancellation, so it is not put on hold again.
    cancellationReviewed: { type: Boolean, default: false },
    adminNote: { type: String, trim: true, maxlength: 500, default: '' },
    history: { type: [historySchema], default: [] },
    // Set when an admin deletes the booking; the record stays.
    bookingDeletedAt: { type: Date, default: null },
    // Each message goes out once.
    requestedAt: { type: Date, default: null },
    endReminderAt: { type: Date, default: null },
    finalNoticeAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const TripCommission = mongoose.model('TripCommission', tripCommissionSchema);

export default TripCommission;
