import mongoose from 'mongoose';

// One commission payment, covering one or more trips (models/TripCommission.js): a slip
// the driver uploaded, or a payment an admin recorded without one.
export const COMMISSION_PAYMENT_STATUS = {
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

export const COMMISSION_PAYMENT_SOURCE = { SLIP: 'slip', MANUAL: 'manual' };

const commissionPaymentSchema = new mongoose.Schema(
  {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    trips: [{ type: mongoose.Schema.Types.ObjectId, ref: 'TripCommission' }],
    amount: { type: Number, required: true, min: 0 }, // total owed when the slip was uploaded
    // The same total per trip: what a trip owes can change after a slip is sent back.
    lines: [
      {
        _id: false,
        trip: { type: mongoose.Schema.Types.ObjectId, ref: 'TripCommission' },
        amount: { type: Number, min: 0 },
      },
    ],
    source: {
      type: String,
      enum: Object.values(COMMISSION_PAYMENT_SOURCE),
      default: COMMISSION_PAYMENT_SOURCE.SLIP,
    },
    slipUrl: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: Object.values(COMMISSION_PAYMENT_STATUS),
      default: COMMISSION_PAYMENT_STATUS.SUBMITTED,
      index: true,
    },
    note: { type: String, trim: true, maxlength: 500, default: '' },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const CommissionPayment = mongoose.model('CommissionPayment', commissionPaymentSchema);

export default CommissionPayment;
