import express from 'express';
import { body, param, query } from 'express-validator';
import { authenticate, authorizeRoles } from '../middleware/authMiddleware.js';
import { vehicleImageUpload, conditionalReviewImageUpload } from '../middleware/cloudinaryUpload.js';
import {
  getDriverApplications,
  getDriverDetails,
  updateDriverStatus,
  setDriverFeatured,
  setDriverCredentials,
  setDriverBriefAlertEmail,
  setDriverEmailVerified,
  setDriverCommissionGrace,
  clearDriverLiveLocation,
  setDriverCommissionEnforceFrom,
  reorderFeaturedDrivers,
  updateDriverDetails,
  listLicenseSubmissions,
  updateLicenseStatus,
  updateLicenseType,
  listDriverCommissions,
  listDriverCommissionBookings,
  updateDriverCommissionStatus,
  getVehicleSubmissions,
  getVehicleDetails,
  updateVehicleStatus,
  updateVehicleDetails,
  addVehicleImages,
  removeVehicleImage,
  deleteVehicle,
  listDeletedDrivers,
  listVehicleAvailability,
  createVehicleAvailability,
  deleteVehicleAvailability,
  listBookings,
  getBookingDetails,
  updateBooking,
  deleteBooking,
  listBriefs,
  getBriefDetails,
  listAbuseSignals,
  setDriverMessagingSuspension,
  updateBrief,
  deleteBrief,
  listOffers,
  updateOfferStatus,
  deleteOffer,
  listConversations,
  updateConversationStatus,
  deleteConversation,
  sendDriverDirectMessage,
  setDriverPassword,
  getUsersList,
  deleteUserAccount,
  previewUserDeletion,
  getAdminSettings,
  updateAdminSettings,
} from '../controllers/adminController.js';
import {
  listAdminReviews,
  updateReviewStatus as updateReviewStatusController,
  createAdminReview,
  updateAdminReview,
  createAdminReviewsBulk,
  deleteAdminReview,
  deleteAdminReviewsBulk,
  removeAdminReviewImage,
  setReviewFeatured,
  reorderFeaturedReviews,
} from '../controllers/reviewController.js';
import { DRIVER_STATUS, USER_ROLES, LICENSE_STATUS, LICENSE_TYPES } from '../models/User.js';
import { VEHICLE_STATUS, VEHICLE_AVAILABILITY_STATUS } from '../models/Vehicle.js';
import { REVIEW_STATUS } from '../models/Review.js';
import { BOOKING_STATUS } from '../models/Booking.js';
import { COMMISSION_STATUS } from '../models/DriverCommission.js';
import { getCommissionCounts, getCommissionLedger, listCommissionPayments } from '../controllers/commissionLedgerController.js';
import { listAdminTripCommissions, reviewCommissionPayment, updateTripCommission } from '../controllers/tripCommissionController.js';
import {
  listCommissionDiscounts,
  createCommissionDiscount,
  updateCommissionDiscount,
  deleteCommissionDiscount,
} from '../controllers/commissionDiscountController.js';

import { getQuoteFunnel } from '../controllers/adminQuoteFunnelController.js';
import {
  requestInsuranceVerification,
  reviewVehicleInsurance,
} from '../controllers/adminVehicleInsuranceController.js';
import { listCoverPhotos, reviewCoverPhoto } from '../controllers/coverPhotoController.js';

const VEHICLE_FEATURE_KEYS = ['englishSpeakingDriver', 'meetAndGreetAtAirport', 'fuelAndInsurance', 'driverMealsAndAccommodation', 'parkingFeesAndTolls', 'allTaxes'];
const toFeatureFlag = (value) =>
  value === true || value === 1 || ['true', '1', 'yes', 'on'].includes(String(value ?? '').toLowerCase().trim());

const router = express.Router();

router.use(authenticate);
router.use(authorizeRoles(USER_ROLES.ADMIN));

router.get('/drivers', getDriverApplications);

router.get(
  '/drivers/:id',
  [param('id').isMongoId().withMessage('Invalid driver identifier')],
  getDriverDetails
);

// Registered before /drivers/:id so "featured-order" isn't captured as an :id.
router.patch(
  '/drivers/featured-order',
  [body('orderedIds').isArray({ min: 1 }).withMessage('orderedIds must be a non-empty array')],
  reorderFeaturedDrivers
);

router.patch(
  '/drivers/:id/brief-alert-email',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('enabled').isBoolean().withMessage('enabled must be true or false'),
  ],
  setDriverBriefAlertEmail
);

// Driver cover photos waiting for approval (controllers/coverPhotoController.js).
router.get('/cover-photos', listCoverPhotos);
router.patch(
  '/drivers/:id/cover-photo',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('action').isIn(['approve', 'reject']).withMessage('action must be approve or reject'),
    body('note').optional({ nullable: true }).isString().trim().isLength({ max: 300 }),
  ],
  reviewCoverPhoto
);

router.patch(
  '/drivers/:id/commission-enforce-from',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('from').optional({ nullable: true }).matches(/^\d{4}-(0[1-9]|1[0-2])$/).withMessage('from must be YYYY-MM'),
  ],
  setDriverCommissionEnforceFrom
);

router.delete(
  '/drivers/:id/live-location',
  [param('id').isMongoId().withMessage('Invalid driver identifier')],
  clearDriverLiveLocation
);

router.patch(
  '/drivers/:id/commission-grace',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('until').optional({ nullable: true }).isISO8601().withMessage('until must be a date'),
  ],
  setDriverCommissionGrace
);

router.patch(
  '/drivers/:id/email-verified',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('verified').isBoolean().withMessage('verified must be true or false'),
  ],
  setDriverEmailVerified
);

router.put(
  '/drivers/:id/credentials',
  [param('id').isMongoId().withMessage('Invalid driver identifier')],
  setDriverCredentials
);

router.patch(
  '/drivers/:id/featured',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('featured').isBoolean().withMessage('featured must be true or false'),
  ],
  setDriverFeatured
);

router.patch(
  '/drivers/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('status')
      .isIn(Object.values(DRIVER_STATUS))
      .withMessage(`Status must be one of: ${Object.values(DRIVER_STATUS).join(', ')}`),
  ],
  updateDriverStatus
);

router.patch(
  '/drivers/:id',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').trim().isEmail().withMessage('Provide a valid email address'),
    body('contactNumber').optional({ nullable: true }).isString().trim(),
    body('description').optional({ nullable: true }).isString().trim(),
    body('tripAdvisor').optional({ nullable: true }).isString().trim(),
    body('address').optional({ nullable: true }).isString().trim(),
    body('experienceYears')
      .optional({ nullable: true })
      .isInt({ min: 0, max: 60 })
      .withMessage('Experience must be between 0 and 60 years')
      .toInt(),
    body('memberSince').optional({ nullable: true }).isISO8601().withMessage('Member since must be a valid date'),
  ],
  updateDriverDetails
);

// Commission per trip (trips starting from 2027); '/commissions' is the monthly system.
router.get('/trip-commissions', listAdminTripCommissions);
router.get('/commission-ledger', getCommissionLedger);
router.get('/commission-payments', listCommissionPayments);
router.get('/commission-counts', getCommissionCounts);
router.patch(
  '/trip-commissions/:id',
  [
    param('id').isMongoId().withMessage('Invalid trip commission'),
    body('action').isIn(['mark-paid', 'waive', 'charge', 'reopen']).withMessage('Unknown action'),
    body('amount').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Enter a valid amount').toFloat(),
    body('note').optional({ nullable: true }).isString().trim().isLength({ max: 500 }),
  ],
  updateTripCommission
);
router.patch(
  '/commission-payments/:id',
  [
    param('id').isMongoId().withMessage('Invalid payment'),
    body('decision').isIn(['approve', 'reject']).withMessage('Unknown decision'),
    body('note').optional({ nullable: true }).isString().trim().isLength({ max: 500 }),
  ],
  reviewCommissionPayment
);

router.get(
  '/commissions',
  [
    query('year').optional().isInt({ min: 2000 }).withMessage('Invalid year'),
    query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Invalid month'),
  ],
  listDriverCommissions
);

router.get(
  '/commissions/:driverId/:year/:month/bookings',
  [
    param('driverId').isMongoId().withMessage('Invalid driver identifier'),
    param('year').isInt({ min: 2000 }).withMessage('Invalid year'),
    param('month').isInt({ min: 1, max: 12 }).withMessage('Invalid month'),
  ],
  listDriverCommissionBookings
);

router.patch(
  '/commissions/:driverId/:year/:month/status',
  [
    param('driverId').isMongoId().withMessage('Invalid driver identifier'),
    param('year').isInt({ min: 2000 }).withMessage('Invalid year'),
    param('month').isInt({ min: 1, max: 12 }).withMessage('Invalid month'),
    body('status')
      .isIn(Object.values(COMMISSION_STATUS))
      .withMessage(`Status must be one of: ${Object.values(COMMISSION_STATUS).join(', ')}`),
    body('adminNote').optional({ nullable: true }).isString().trim().isLength({ max: 500 }),
  ],
  updateDriverCommissionStatus
);

router.post(
  '/drivers/:id/email',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('subject')
      .isString()
      .trim()
      .isLength({ min: 3, max: 120 })
      .withMessage('Subject must be between 3 and 120 characters'),
    body('message')
      .isString()
      .trim()
      .isLength({ min: 10, max: 2000 })
      .withMessage('Message must be between 10 and 2000 characters'),
  ],
  sendDriverDirectMessage
);

router.post(
  '/drivers/:id/password',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters long')
      .matches(/[a-z]/)
      .withMessage('Password must include a lowercase letter')
      .matches(/[A-Z]/)
      .withMessage('Password must include an uppercase letter')
      .matches(/[0-9]/)
      .withMessage('Password must include a number'),
  ],
  setDriverPassword
);

router.get(
  '/licenses',
  [query('status').optional().isIn(Object.values(LICENSE_STATUS)).withMessage('Invalid license status')],
  listLicenseSubmissions
);

router.patch(
  '/licenses/:id/type',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('licenseType')
      .isIn(Object.values(LICENSE_TYPES))
      .withMessage(`License type must be one of: ${Object.values(LICENSE_TYPES).join(', ')}`),
  ],
  updateLicenseType
);

router.patch(
  '/licenses/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('status')
      .isIn(Object.values(LICENSE_STATUS))
      .withMessage(`Status must be one of: ${Object.values(LICENSE_STATUS).join(', ')}`),
    body('adminNote').optional().isString().trim().isLength({ max: 500 }),
  ],
  updateLicenseStatus
);

router.get('/vehicles', getVehicleSubmissions);

// Insurance: ask the driver to verify it again, or record the verdict on what they sent.
router.post(
  '/vehicles/:id/insurance/request',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('note').optional().isString().trim().isLength({ max: 500 }),
  ],
  requestInsuranceVerification
);
router.patch(
  '/vehicles/:id/insurance',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('status').isIn(['verified', 'rejected']).withMessage('Status must be verified or rejected'),
    body('reason').optional().isString().trim().isLength({ max: 500 }),
  ],
  reviewVehicleInsurance
);

router.get(
  '/vehicles/:id',
  [param('id').isMongoId().withMessage('Invalid vehicle identifier')],
  getVehicleDetails
);

router.patch(
  '/vehicles/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('status')
      .isIn(Object.values(VEHICLE_STATUS))
      .withMessage(`Status must be one of: ${Object.values(VEHICLE_STATUS).join(', ')}`),
    body('rejectedReason').optional().isString().trim().isLength({ max: 500 }),
  ],
  updateVehicleStatus
);

router.patch(
  '/vehicles/:id',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('model').trim().notEmpty().withMessage('Vehicle model is required'),
    body('year')
      .isInt({ min: 1990, max: new Date().getFullYear() + 1 })
      .withMessage('Enter a valid year')
      .toInt(),
    body('description').optional().isString().trim(),
    body('pricePerDay')
      .isFloat({ min: 35, max: 250 })
      .withMessage('Price per day must be between $35 and $250 USD')
      .toFloat(),
    body('seats').optional().isInt({ min: 1 }).withMessage('Seats must be at least 1').toInt(),
    // Ticked or not: anything other than a clear yes is saved as not included.
    ...VEHICLE_FEATURE_KEYS.map((key) => body(key).optional().customSanitizer(toFeatureFlag)),
  ],
  updateVehicleDetails
);

router.post(
  '/vehicles/:id/images',
  vehicleImageUpload.array('images', 5),
  [param('id').isMongoId().withMessage('Invalid vehicle identifier')],
  addVehicleImages
);

router.delete(
  '/vehicles/:id/images',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('image').isString().trim().notEmpty().withMessage('Image path is required'),
  ],
  removeVehicleImage
);

router.delete(
  '/vehicles/:id',
  [param('id').isMongoId().withMessage('Invalid vehicle identifier')],
  deleteVehicle
);

// Admin can view and edit a vehicle's driver-set availability, but not the
// booking-derived blocks — those are returned read-only by the GET.
router.get(
  '/vehicles/:id/availability',
  [param('id').isMongoId().withMessage('Invalid vehicle identifier')],
  listVehicleAvailability
);

router.post(
  '/vehicles/:id/availability',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('startDate').isISO8601().withMessage('Start date must be a valid ISO date'),
    body('endDate').isISO8601().withMessage('End date must be a valid ISO date'),
    body('status')
      .optional()
      .isIn(Object.values(VEHICLE_AVAILABILITY_STATUS))
      .withMessage(
        `Status must be one of: ${Object.values(VEHICLE_AVAILABILITY_STATUS).join(', ')}`
      ),
    body('note').optional().isString().trim().isLength({ max: 500 }),
  ],
  createVehicleAvailability
);

router.delete(
  '/vehicles/:id/availability/:availabilityId',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    param('availabilityId').isMongoId().withMessage('Invalid availability identifier'),
  ],
  deleteVehicleAvailability
);

router.get(
  '/reviews',
  [query('driver').optional().isMongoId().withMessage('Invalid driver identifier')],
  listAdminReviews
);

router.post(
  '/reviews',
  // Parse attached photos (multipart) into req.files; JSON requests pass straight through.
  conditionalReviewImageUpload,
  [
    body('driver').isMongoId().withMessage('Driver is required'),
    body('vehicle').optional().isMongoId().withMessage('Vehicle must be valid'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('title').optional().isString().trim().isLength({ max: 120 }),
    body('comment')
      .isString()
      .trim()
      .isLength({ min: 10, max: 1200 })
      .withMessage('Review comment must be between 10 and 1200 characters'),
    body('travelerName').optional().isString().trim().isLength({ min: 1, max: 120 }),
    body('reviewDate').optional({ checkFalsy: true }).isISO8601(),
    body('visitedStartDate').optional({ checkFalsy: true }).isISO8601(),
    body('visitedEndDate').optional({ checkFalsy: true }).isISO8601(),
    body('status')
      .optional()
      .isIn(Object.values(REVIEW_STATUS))
      .withMessage(`Status must be one of: ${Object.values(REVIEW_STATUS).join(', ')}`),
  ],
  createAdminReview
);

router.post('/reviews/bulk', createAdminReviewsBulk);

router.delete(
  '/reviews/bulk',
  [body('ids').isArray({ min: 1 }).withMessage('Provide a non-empty list of review ids')],
  deleteAdminReviewsBulk
);

// Registered before /reviews/:id so "featured-order" isn't captured as an :id.
router.patch(
  '/reviews/featured-order',
  [body('orderedIds').isArray({ min: 1 }).withMessage('Provide a non-empty list of review ids')],
  reorderFeaturedReviews
);

router.delete(
  '/reviews/:id',
  [param('id').isMongoId().withMessage('Invalid review identifier')],
  deleteAdminReview
);

router.patch(
  '/reviews/:id',
  conditionalReviewImageUpload,
  [
    param('id').isMongoId().withMessage('Invalid review identifier'),
    body('driver').optional().isMongoId().withMessage('Invalid driver identifier'),
    body('vehicle').optional({ checkFalsy: true }).isMongoId().withMessage('Vehicle must be valid'),
    body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('title').optional().isString().trim().isLength({ max: 120 }),
    body('comment').optional().isString().trim().isLength({ min: 10, max: 1200 }).withMessage('Review comment must be between 10 and 1200 characters'),
    body('travelerName').optional().isString().trim().isLength({ min: 1, max: 120 }),
    body('reviewDate').optional({ checkFalsy: true }).isISO8601(),
    body('visitedStartDate').optional({ checkFalsy: true }).isISO8601(),
    body('visitedEndDate').optional({ checkFalsy: true }).isISO8601(),
    body('status')
      .optional()
      .isIn(Object.values(REVIEW_STATUS))
      .withMessage(`Status must be one of: ${Object.values(REVIEW_STATUS).join(', ')}`),
  ],
  updateAdminReview
);

router.delete(
  '/reviews/:id/images',
  [
    param('id').isMongoId().withMessage('Invalid review identifier'),
    body('image').isString().trim().notEmpty().withMessage('Image path is required'),
  ],
  removeAdminReviewImage
);

router.patch(
  '/reviews/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid review identifier'),
    body('status')
      .isIn(Object.values(REVIEW_STATUS))
      .withMessage(`Status must be one of: ${Object.values(REVIEW_STATUS).join(', ')}`),
    body('adminNote').optional().isString().trim().isLength({ max: 500 }),
  ],
  updateReviewStatusController
);

router.patch(
  '/reviews/:id/featured',
  [
    param('id').isMongoId().withMessage('Invalid review identifier'),
    body('featured').isBoolean().withMessage('featured must be true or false'),
  ],
  setReviewFeatured
);

router.get('/abuse-signals', listAbuseSignals);

router.patch(
  '/drivers/:id/messaging-suspension',
  [
    param('id').isMongoId().withMessage('Invalid driver identifier'),
    body('hours').optional({ nullable: true }).isInt({ min: 0, max: 8760 }).withMessage('Invalid duration'),
    body('reason').optional({ nullable: true }).isString().trim().isLength({ max: 300 }),
  ],
  setDriverMessagingSuspension
);

router.get('/deleted-drivers', listDeletedDrivers);

router.get('/bookings', listBookings);

router.get(
  '/bookings/:id',
  [param('id').isMongoId().withMessage('Invalid booking identifier')],
  getBookingDetails
);

router.patch(
  '/bookings/:id',
  [
    param('id').isMongoId().withMessage('Invalid booking identifier'),
    body('status')
      .optional()
      .isIn(Object.values(BOOKING_STATUS))
      .withMessage(`Status must be one of: ${Object.values(BOOKING_STATUS).join(', ')}`),
    body('startDate').optional().isISO8601().withMessage('Start date must be a valid ISO date'),
    body('endDate').optional().isISO8601().withMessage('End date must be a valid ISO date'),
    body('pricePerDay')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Price per day must be a positive number'),
    body('totalPrice')
      .optional()
      .isFloat({ min: 0 })
      .withMessage('Total price must be a positive number'),
    body('paymentNote').optional().isString().trim().isLength({ max: 500 }),
    body('startPoint').optional().isString().trim().isLength({ max: 200 }),
    body('endPoint').optional().isString().trim().isLength({ max: 200 }),
    body('specialRequests').optional().isString().trim().isLength({ max: 1000 }),
    body('flightNumber').optional().isString().trim().isLength({ max: 40 }),
    body('arrivalTime').optional().isString().trim().isLength({ max: 80 }),
    body('departureTime').optional().isString().trim().isLength({ max: 80 }),
  ],
  updateBooking
);

router.delete(
  '/bookings/:id',
  [param('id').isMongoId().withMessage('Invalid booking identifier')],
  deleteBooking
);

router.get('/briefs', listBriefs);

router.get(
  '/briefs/:id',
  [param('id').isMongoId().withMessage('Invalid brief identifier')],
  getBriefDetails
);

router.patch(
  '/briefs/:id',
  [
    param('id').isMongoId().withMessage('Invalid brief identifier'),
    body('status').optional().isIn(['open', 'booked', 'closed']),
    body('startDate').optional().isISO8601(),
    body('endDate').optional().isISO8601(),
    body('startLocation').optional().isString().trim().isLength({ max: 200 }),
    body('endLocation').optional().isString().trim().isLength({ max: 200 }),
    body('message').optional().isString().trim().isLength({ min: 1, max: 2000 }),
    body('country').optional().isString().trim().isLength({ min: 1, max: 120 }),
  ],
  updateBrief
);

router.delete(
  '/briefs/:id',
  [param('id').isMongoId().withMessage('Invalid brief identifier')],
  deleteBrief
);

router.get('/offers', listOffers);

router.patch(
  '/offers/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid offer identifier'),
    body('status')
      .isIn(['pending', 'accepted', 'declined'])
      .withMessage('Status must be pending, accepted, or declined'),
  ],
  updateOfferStatus
);

router.delete(
  '/offers/:id',
  [param('id').isMongoId().withMessage('Invalid offer identifier')],
  deleteOffer
);

router.get('/conversations', listConversations);

router.patch(
  '/conversations/:id/status',
  [
    param('id').isMongoId().withMessage('Invalid conversation identifier'),
    body('status')
      .isIn(['active', 'closed'])
      .withMessage('Status must be active or closed'),
  ],
  updateConversationStatus
);

router.delete(
  '/conversations/:id',
  [param('id').isMongoId().withMessage('Invalid conversation identifier')],
  deleteConversation
);

router.get('/discounts', listCommissionDiscounts);

router.post(
  '/discounts',
  [
    body('name').trim().notEmpty().withMessage('Discount name is required').isLength({ max: 160 }),
    body('description').optional().isString().trim().isLength({ max: 1000 }),
    body('discountPercent')
      .isFloat({ min: 0, max: 8 })
      .withMessage('Discount must be between 0% and 8%')
      .toFloat(),
    body('startDate').isISO8601().withMessage('Start date must be a valid ISO date'),
    body('endDate').isISO8601().withMessage('End date must be a valid ISO date'),
    body('active').optional().trim().custom((value) => {
      if (typeof value === 'boolean') return true;
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
  ],
  createCommissionDiscount
);

router.patch(
  '/discounts/:id',
  [
    param('id').isMongoId().withMessage('Invalid discount identifier'),
    body('name').optional().isString().trim().notEmpty().isLength({ max: 160 }),
    body('description').optional().isString().trim().isLength({ max: 1000 }),
    body('discountPercent')
      .optional()
      .isFloat({ min: 0, max: 8 })
      .withMessage('Discount must be between 0% and 8%')
      .toFloat(),
    body('startDate').optional().isISO8601().withMessage('Start date must be a valid ISO date'),
    body('endDate').optional().isISO8601().withMessage('End date must be a valid ISO date'),
    body('active').optional().trim().custom((value) => {
      if (typeof value === 'boolean') return true;
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
  ],
  updateCommissionDiscount
);

router.delete(
  '/discounts/:id',
  [param('id').isMongoId().withMessage('Invalid discount identifier')],
  deleteCommissionDiscount
);

router.get('/users', getUsersList);

router.get(
  '/users/:id/deletion-preview',
  [param('id').isMongoId().withMessage('Invalid user identifier')],
  previewUserDeletion
);

// Erases personal data but keeps the row: bookings, reviews and commission
// records all hold required refs to it. See services/accountDeletionService.js.
router.delete(
  '/users/:id',
  [param('id').isMongoId().withMessage('Invalid user identifier')],
  deleteUserAccount
);

router.get('/reports/quote-funnel', getQuoteFunnel);

router.get('/settings', getAdminSettings);
router.patch(
  '/settings',
  [body('driverAutoApproval').optional().isBoolean().withMessage('driverAutoApproval must be a boolean')],
  updateAdminSettings
);

export default router;
