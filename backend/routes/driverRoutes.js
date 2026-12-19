import express from 'express';
import { body, param } from 'express-validator';
import { authenticate, ensureApprovedDriver } from '../middleware/authMiddleware.js';
import { vehicleSubmissionUpload, commissionSlipUpload, conditionalLicenseUpload, coverPhotoUpload } from '../middleware/cloudinaryUpload.js';
import { uploadCoverPhoto, removeCoverPhoto } from '../controllers/coverPhotoController.js';
import {
  getDriverOverview,
  updateDriverLicense,
  getDriverVehicles,
  createDriverVehicle,
  updateDriverVehicle,
  getVehicleAvailability,
  createVehicleAvailability,
  updateVehicleAvailability,
  deleteVehicleAvailability,
  deleteDriverVehicle,
  completeDriverProfileTour,
  registerPushToken,
  unregisterPushToken,
} from '../controllers/driverController.js';
import {
  getDriverEarningsHistory,
  getDriverEarningsSummary,
  uploadCommissionPaymentSlip,
} from '../controllers/driverEarningsController.js';
import { listDriverTripCommissions, submitCommissionPayment } from '../controllers/tripCommissionController.js';
import { VEHICLE_AVAILABILITY_STATUS } from '../models/Vehicle.js';
import { LICENSE_TYPES } from '../models/User.js';

const router = express.Router();

router.use(authenticate);
router.use(ensureApprovedDriver);

router.get('/overview', getDriverOverview);
router.put(
  '/license',
  conditionalLicenseUpload,
  [
    body('licenseType')
      .isIn(Object.values(LICENSE_TYPES))
      .withMessage(`License type must be one of: ${Object.values(LICENSE_TYPES).join(', ')}`),
  ],
  updateDriverLicense
);
router.post('/onboarding/profile-tour/complete', completeDriverProfileTour);
// Profile cover photo: uploaded here, shown publicly once an admin approves it.
router.post('/cover-photo', coverPhotoUpload, uploadCoverPhoto);
router.delete('/cover-photo', removeCoverPhoto);
router.post(
  '/push-token',
  [body('token').isString().trim().notEmpty().withMessage('Push token is required')],
  registerPushToken
);
router.delete(
  '/push-token',
  [body('token').isString().trim().notEmpty().withMessage('Push token is required')],
  unregisterPushToken
);
router.get('/vehicles', getDriverVehicles);
router.post(
  '/vehicles',
  vehicleSubmissionUpload,
  [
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
    body('englishSpeakingDriver').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('meetAndGreetAtAirport').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('fuelAndInsurance').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('driverMealsAndAccommodation').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('parkingFeesAndTolls').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('allTaxes').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
  ],
  createDriverVehicle
);

router.patch(
  '/vehicles/:id',
  vehicleSubmissionUpload,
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
    body('englishSpeakingDriver').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('meetAndGreetAtAirport').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('fuelAndInsurance').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('driverMealsAndAccommodation').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('parkingFeesAndTolls').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('allTaxes').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
  ],
  updateDriverVehicle
);

router.delete(
  '/vehicles/:id',
  [param('id').isMongoId().withMessage('Invalid vehicle identifier')],
  deleteDriverVehicle
);

router.get(
  '/vehicles/:id/availability',
  [param('id').isMongoId().withMessage('Invalid vehicle identifier')],
  getVehicleAvailability
);

router.post(
  '/vehicles/:id/availability',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    body('startDate')
      .isISO8601()
      .withMessage('Start date must be a valid ISO date'),
    body('endDate')
      .isISO8601()
      .withMessage('End date must be a valid ISO date'),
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

router.patch(
  '/vehicles/:id/availability/:availabilityId',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    param('availabilityId').isMongoId().withMessage('Invalid availability identifier'),
    body('startDate')
      .optional()
      .isISO8601()
      .withMessage('Start date must be a valid ISO date'),
    body('endDate')
      .optional()
      .isISO8601()
      .withMessage('End date must be a valid ISO date'),
    body('status')
      .optional()
      .isIn(Object.values(VEHICLE_AVAILABILITY_STATUS))
      .withMessage(
        `Status must be one of: ${Object.values(VEHICLE_AVAILABILITY_STATUS).join(', ')}`
      ),
    body('note').optional().isString().trim().isLength({ max: 500 }),
  ],
  updateVehicleAvailability
);

router.delete(
  '/vehicles/:id/availability/:availabilityId',
  [
    param('id').isMongoId().withMessage('Invalid vehicle identifier'),
    param('availabilityId').isMongoId().withMessage('Invalid availability identifier'),
  ],
  deleteVehicleAvailability
);

// Commission per trip (trips starting from 2027).
router.get('/commissions', listDriverTripCommissions);
router.post('/commissions/payments', commissionSlipUpload.single('slip'), submitCommissionPayment);

// Monthly commission (earlier trips).
router.get('/earnings/summary', getDriverEarningsSummary);
router.get('/earnings/history', getDriverEarningsHistory);
router.post(
  '/earnings/:commissionId/payment-slip',
  [param('commissionId').isMongoId().withMessage('Invalid commission reference')],
  commissionSlipUpload.single('slip'),
  uploadCommissionPaymentSlip
);

export default router;
