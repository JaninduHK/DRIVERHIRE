import express from 'express';
import { body } from 'express-validator';
import {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
  verifyEmail,
  resendVerificationEmail,
  getCurrentUser,
  updateProfile,
  updatePassword,
  requestPasswordReset,
  resetPassword,
  deleteOwnAccount,
  updateLanguage,
} from '../controllers/authController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { registerPushToken, unregisterPushToken } from '../controllers/driverController.js';
import { conditionalProfileUpload, conditionalDriverRegistrationUpload } from '../middleware/cloudinaryUpload.js';
import { USER_ROLES, LICENSE_TYPES } from '../models/User.js';

const router = express.Router();

const passwordRules = body('password')
  .isLength({ min: 8 })
  .withMessage('Password must be at least 8 characters long')
  .matches(/[a-z]/)
  .withMessage('Password must include a lowercase letter')
  .matches(/[A-Z]/)
  .withMessage('Password must include an uppercase letter')
  .matches(/[0-9]/)
  .withMessage('Password must include a number');

router.post(
  '/register',
  // Parses multipart bodies (driver signups attach a profile photo + license photo)
  // before the validators below read req.body — plain JSON signups pass straight through.
  conditionalDriverRegistrationUpload,
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    passwordRules,
    body('role')
      .optional()
      .isIn(Object.values(USER_ROLES))
      .withMessage(`Role must be one of: ${Object.values(USER_ROLES).join(', ')}`),
    body('adminCode').optional().isString(),
    body('experienceYears')
      .if((value, { req }) => (req.body.role || USER_ROLES.GUEST) === USER_ROLES.DRIVER)
      .isInt({ min: 0, max: 60 })
      .withMessage('Experience years must be between 0 and 60')
      .toInt(),
    body('licenseType')
      .if((value, { req }) => (req.body.role || USER_ROLES.GUEST) === USER_ROLES.DRIVER)
      .isIn(Object.values(LICENSE_TYPES))
      .withMessage(`License type must be one of: ${Object.values(LICENSE_TYPES).join(', ')}`),
  ],
  registerUser
);

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  loginUser
);

router.post(
  '/refresh',
  [body('refreshToken').isString().notEmpty().withMessage('Refresh token is required')],
  refreshAccessToken
);

router.post('/logout', [body('refreshToken').optional().isString()], logoutUser);

router.get('/verify-email', verifyEmail);

router.post(
  '/resend-verification',
  [body('email').isEmail().withMessage('Valid email is required')],
  resendVerificationEmail
);

router.post(
  '/password/reset/request',
  [body('email').isEmail().withMessage('Valid email is required')],
  requestPasswordReset
);

router.post(
  '/password/reset/confirm',
  [body('token').isString().notEmpty().withMessage('Reset token is required'), passwordRules],
  resetPassword
);

router.get('/me', authenticate, getCurrentUser);
router.put('/language', authenticate, updateLanguage);

router.put(
  '/profile',
  authenticate,
  conditionalProfileUpload,
  [
    body('name').optional().isString().trim().isLength({ min: 1, max: 120 }).withMessage('Name cannot be empty'),
    body('contactNumber').optional().isString().trim().isLength({ max: 40 }),
    body('description').optional().isString().trim().isLength({ max: 1000 }),
    body('tripAdvisor').optional().isString().trim().isLength({ max: 200 }),
    body('address').optional().isString().trim().isLength({ max: 200 }),
    body('currentLatitude').optional().isFloat({ min: -90, max: 90 }).toFloat(),
    body('currentLongitude').optional().isFloat({ min: -180, max: 180 }).toFloat(),
    body('currentTown').optional().isString().trim().isLength({ max: 60 }),
    body('currentLocationLabel').optional().isString().trim().isLength({ max: 120 }),
    body('experienceYears').optional().isInt({ min: 0, max: 60 }).toInt(),
    // Multipart sends booleans as strings, so accept both spellings of each value.
    body('shareLiveLocation').optional().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', 'false', '1', '0', 'yes', 'no', 'on', 'off'].includes(normalized);
    }).withMessage('shareLiveLocation must be a boolean'),
    body('removeProfilePhoto').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
    body('clearLocation').optional().trim().custom((value) => {
      const normalized = String(value).toLowerCase().trim();
      return ['true', '1', 'yes', 'on'].includes(normalized) || value === false || value === 0 || value === '';
    }),
  ],
  updateProfile
);

router.put(
  '/password',
  authenticate,
  [
    body('currentPassword').isString().notEmpty().withMessage('Current password is required'),
    passwordRules,
  ],
  updatePassword
);

// Push tokens for any signed-in user (the traveller app; drivers use /driver/push-token).
router.post('/push-token', authenticate, [body('token').isString().trim().notEmpty()], registerPushToken);
router.delete('/push-token', authenticate, [body('token').isString().trim().notEmpty()], unregisterPushToken);

router.delete(
  '/account',
  authenticate,
  [body('password').optional().isString()],
  deleteOwnAccount
);

export default router;
