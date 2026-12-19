import mongoose from 'mongoose';

export const COMMISSION_STATUS = {
  PENDING: 'pending',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
};

const statusValues = Object.values(COMMISSION_STATUS);

const driverCommissionSchema = new mongoose.Schema(
  {
    driver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    year: {
      type: Number,
      required: true,
      min: 2000,
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    bookingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalGross: {
      type: Number,
      default: 0,
      min: 0,
    },
    commissionRate: {
      type: Number,
      default: 0.08,
      min: 0,
      max: 1,
    },
    commissionDue: {
      type: Number,
      default: 0,
      min: 0,
    },
    driverEarnings: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Late payment charges (Driver Terms 6.8-6.10), kept up to date by the hourly
    // commission sweep. Owed in addition to commissionDue; 0 when not applicable.
    lateFee: { type: Number, default: 0, min: 0 },
    lateInterest: { type: Number, default: 0, min: 0 },
    lateChargesUpdatedAt: Date,
    status: {
      type: String,
      enum: statusValues,
      default: COMMISSION_STATUS.PENDING,
      index: true,
    },
    paymentSlipUrl: {
      type: String,
      trim: true,
    },
    paymentSlipFilename: {
      type: String,
      trim: true,
    },
    paymentSlipUploadedAt: Date,
    adminNote: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    lastRecalculatedAt: Date,
    // Slips and admin decisions, oldest first (`by`: the admin or driver).
    history: {
      type: [
        {
          _id: false,
          at: { type: Date, required: true },
          by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
          action: { type: String, required: true },
          amount: { type: Number, default: null },
          note: { type: String, trim: true, maxlength: 500, default: '' },
        },
      ],
      default: [],
    },
    // Set when the monthly "commission due" email goes out, so a restart or an
    // extra tick can never chase the same driver twice for the same month.
    reminderSentAt: {
      type: Date,
      default: null,
    },
    // Freeze-warning emails for this month (services/commissionFreezeService.js):
    // a few days before the deadline, and on the last day.
    freezeWarningSentAt: {
      type: Date,
      default: null,
    },
    freezeFinalNoticeSentAt: {
      type: Date,
      default: null,
    },
    // Day of the month (Sri Lanka time) of the last reminder in the series before
    // the deadline (3rd, 5th, 7th, 9th), so each one goes out once.
    freezeWarningLastDay: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

driverCommissionSchema.index({ driver: 1, year: 1, month: 1 }, { unique: true });

driverCommissionSchema.set('toJSON', {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();
    ret.driver = ret.driver?.toString();
    delete ret._id;
    delete ret.__v;
    return ret;
  },
});

const DriverCommission = mongoose.model('DriverCommission', driverCommissionSchema);

export default DriverCommission;
