import { nearestTownName, townPin } from '../utils/driverPin.js';
import crypto from 'crypto';
import { validationResult } from 'express-validator';
import User, { DRIVER_STATUS, USER_ROLES, LICENSE_STATUS } from '../models/User.js';
import { getSetting, SETTING_KEYS } from '../models/Setting.js';
import RefreshToken from '../models/RefreshToken.js';
import { generateAccessToken } from '../utils/jwt.js';
import { issueRefreshToken, hashRefreshToken } from '../utils/refreshToken.js';
import buildAppUrl from '../utils/url.js';
import {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
} from '../services/emailService.js';
import { buildAssetUrl } from '../utils/assetUtils.js';
import * as cloudinaryService from '../services/cloudinaryService.js';
import { anonymizeUser } from '../services/accountDeletionService.js';
import { matchLocation, normalizeDriverBase, normalizeServiceAreas } from '../constants/locations.js';

const buildVerificationUrl = (token) => {
  const url = new URL(buildAppUrl('/verify-email'));
  url.searchParams.set('token', token);
  return url.toString();
};

const createVerificationToken = () => {
  const token = crypto.randomBytes(48).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  return { token, hash, expires };
};

const createPasswordResetToken = () => {
  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const expires = new Date(Date.now() + 60 * 60 * 1000); // 60 minutes
  return { token, hash, expires };
};

const buildPasswordResetUrl = (token) => {
  const url = new URL(buildAppUrl('/reset-password'));
  url.searchParams.set('token', token);
  return url.toString();
};

const handleValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  return null;
};

export const registerUser = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  try {
    const {
      name,
      email,
      password,
      role,
      adminCode,
      contactNumber,
      description,
      tripAdvisor,
      address,
      experienceYears,
      licenseType,
    } = req.body;
    // Populated only for multipart signups (see conditionalDriverRegistrationUpload) —
    // a plain JSON signup (traveller/admin) has neither.
    const profilePhotoFile = req.files?.profilePhoto?.[0];
    const licenseImageFile = req.files?.licenseImage?.[0];
    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(409).json({ message: 'Email already in use' });
    }

    const normalizedRole = role ? role.toLowerCase() : USER_ROLES.GUEST;

    if (!Object.values(USER_ROLES).includes(normalizedRole)) {
      return res.status(400).json({ message: 'Invalid role provided' });
    }

    if (normalizedRole === USER_ROLES.GUEST) {
      return res.status(400).json({
        message: 'Traveller accounts must sign in with SSO.',
      });
    }

    if (normalizedRole === USER_ROLES.ADMIN) {
      const requiredAdminCode = process.env.ADMIN_SETUP_CODE;
      if (!requiredAdminCode || adminCode !== requiredAdminCode) {
        return res.status(403).json({ message: 'Invalid admin setup code' });
      }
    }

    const user = new User({
      name,
      email: email.toLowerCase(),
      role: normalizedRole,
    });

    // Set when an auto-approved driver should be logged straight in (no verification wall).
    let autoApprovedDriver = false;

    if (normalizedRole === USER_ROLES.DRIVER) {
      const requiredDriverFields = [
        { key: 'contactNumber', value: contactNumber },
        { key: 'description', value: description },
        { key: 'address', value: address },
        { key: 'experienceYears', value: experienceYears },
        { key: 'licenseType', value: licenseType },
      ];

      const missingFields = requiredDriverFields
        .filter(({ value }) => value === undefined || value === null || (typeof value === 'string' && !value.trim()))
        .map(({ key }) => key);

      // Required alongside the rest — a driver application isn't reviewable without
      // a face to match to the name or a license photo to verify.
      if (!profilePhotoFile) missingFields.push('profilePhoto');
      if (!licenseImageFile) missingFields.push('licenseImage');

      if (missingFields.length > 0) {
        return res.status(400).json({
          message: `Missing required driver field${missingFields.length > 1 ? 's' : ''}: ${missingFields.join(
            ', '
          )}`,
        });
      }

      user.contactNumber = contactNumber.trim();
      user.description = description.trim();
      // Drivers choose their base town from a fixed list (constants/locations.js).
      const base = normalizeDriverBase(address);
      if (!base.ok) {
        return res.status(400).json({ message: base.message });
      }
      user.address = base.value;
      if (req.body.serviceAreas !== undefined) {
        const areas = normalizeServiceAreas(req.body.serviceAreas);
        if (!areas.ok) {
          return res.status(400).json({ message: areas.message });
        }
        user.serviceAreas = areas.value;
      }
      user.tripAdvisor = tripAdvisor ? tripAdvisor.trim() : '';
      const normalizedExperience = Math.max(
        0,
        Math.min(60, Math.round(Number(experienceYears) || 0))
      );
      user.experienceYears = normalizedExperience;
      user.licenseType = licenseType;
      user.licenseStatus = LICENSE_STATUS.PENDING;
      user.licenseSubmittedAt = new Date();

      try {
        const profileFilename = cloudinaryService.generateUniqueFilename(`user-${user._id}`);
        user.profilePhoto = await cloudinaryService.uploadImage(
          profilePhotoFile.buffer,
          'profiles',
          profileFilename
        );

        const licenseFilename = cloudinaryService.generateUniqueFilename(`license-${user._id}`);
        user.licenseImage = await cloudinaryService.uploadImage(
          licenseImageFile.buffer,
          'licenses',
          licenseFilename
        );
      } catch (uploadError) {
        console.error('Driver registration image upload error:', uploadError);
        return res.status(500).json({ message: 'Unable to upload your photos. Please try again.' });
      }

      // Approve new drivers automatically when the admin has enabled that mode.
      const autoApproveDrivers = Boolean(
        await getSetting(SETTING_KEYS.DRIVER_AUTO_APPROVAL, false)
      );
      if (autoApproveDrivers) {
        user.driverStatus = DRIVER_STATUS.APPROVED;
        user.driverApprovedAt = new Date();
        // Auto-approved drivers go straight into the app, so skip the email-verification
        // wall — the admin has opted into unattended onboarding.
        user.isVerified = true;
        autoApprovedDriver = true;
      } else {
        user.driverStatus = DRIVER_STATUS.PENDING;
      }
    }

    await user.setPassword(password);

    // Auto-approved drivers get a session immediately so the app opens to the overview
    // instead of the "application pending" screen.
    if (autoApprovedDriver) {
      await user.save();
      const accessToken = generateAccessToken(user);
      const refreshToken = await issueRefreshToken(user);
      return res.status(201).json({
        message: 'Registration successful.',
        token: accessToken,
        refreshToken,
        user: user.toJSON(),
      });
    }

    const { token, hash, expires } = createVerificationToken();
    user.verificationToken = hash;
    user.verificationTokenExpires = expires;

    await user.save();

    const verificationUrl = buildVerificationUrl(token);
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verificationUrl,
    });

    return res.status(201).json({
      message: 'Registration successful. Check your email to verify your account.',
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ message: 'Unable to register user' });
  }
};

export const loginUser = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || user.deletedAt) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const passwordMatches = await user.comparePassword(password);
    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (!user.isVerified) {
      return res.status(403).json({ message: 'Email verification required' });
    }

    const token = generateAccessToken(user);
    const refreshToken = await issueRefreshToken(user);

    return res.json({
      token,
      refreshToken,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Unable to login' });
  }
};

// Exchanges a refresh token for a new access token, rotating the refresh
// token in the process. If a token that's already been rotated away is
// presented again, treat it as a sign of theft/replay and revoke every
// other live refresh token for that user.
export const refreshAccessToken = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  const { refreshToken } = req.body;

  try {
    const tokenHash = hashRefreshToken(refreshToken);
    const stored = await RefreshToken.findOne({ tokenHash });

    if (!stored || stored.expiresAt <= new Date()) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    if (stored.revokedAt) {
      // A revoked token is not automatically an attack. Rotation hands the client
      // a replacement, and on mobile that replacement is regularly lost: the
      // response never arrives, the app is killed, or the SecureStore write
      // fails. The driver then reopens the app holding the only token it managed
      // to persist - the old one - and nuking every session for that is what was
      // logging drivers out at random.
      //
      // Whether the replacement was ever exchanged separates the two cases. Never
      // used means nobody holds it, so this is the lost replacement and we
      // reissue. Already used means two parties hold tokens from one chain, which
      // is genuine reuse, and every session dies.
      const replacement = stored.replacedByTokenHash
        ? await RefreshToken.findOne({ tokenHash: stored.replacedByTokenHash })
        : null;

      if (!replacement || replacement.usedAt) {
        await RefreshToken.updateMany(
          { user: stored.user, revokedAt: null },
          { $set: { revokedAt: new Date() } }
        );
        return res.status(401).json({ message: 'Invalid refresh token' });
      }

      // Benign: retire the replacement nobody ever collected, then fall through
      // and mint a fresh pair from this token.
      replacement.revokedAt = new Date();
      await replacement.save();
    }

    const user = await User.findById(stored.user);
    if (!user || user.deletedAt) {
      return res.status(401).json({ message: 'Invalid refresh token' });
    }

    const newRefreshToken = await issueRefreshToken(user);
    stored.revokedAt = new Date();
    stored.usedAt = stored.usedAt ?? new Date();
    stored.replacedByTokenHash = hashRefreshToken(newRefreshToken);
    await stored.save();

    const token = generateAccessToken(user);

    return res.json({
      token,
      refreshToken: newRefreshToken,
      user: user.toJSON(),
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    return res.status(500).json({ message: 'Unable to refresh session' });
  }
};

export const logoutUser = async (req, res) => {
  const { refreshToken } = req.body || {};
  try {
    if (refreshToken && typeof refreshToken === 'string') {
      await RefreshToken.updateOne(
        { tokenHash: hashRefreshToken(refreshToken) },
        { $set: { revokedAt: new Date() } }
      );
    }
    return res.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error);
    return res.json({ success: true });
  }
};

export const verifyEmail = async (req, res) => {
  const tokenFromRequest = req.query.token || req.body.token;

  if (!tokenFromRequest) {
    return res.status(400).json({ message: 'Verification token missing' });
  }

  try {
    const hashedToken = crypto.createHash('sha256').update(tokenFromRequest).digest('hex');

    const user = await User.findOne({
      verificationToken: hashedToken,
      verificationTokenExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Token invalid or expired' });
    }

    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();

    const token = generateAccessToken(user);
    const responseUser = user.toJSON();

    if (responseUser.profilePhoto) {
      responseUser.profilePhoto = buildAssetUrl(responseUser.profilePhoto, req);
    }

    return res.json({
      message: 'Email verified successfully',
      token,
      user: responseUser,
    });
  } catch (error) {
    console.error('Email verification error:', error);
    return res.status(500).json({ message: 'Unable to verify email' });
  }
};

export const resendVerificationEmail = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(404).json({ message: 'Account not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Account already verified' });
    }

    const { token, hash, expires } = createVerificationToken();
    user.verificationToken = hash;
    user.verificationTokenExpires = expires;
    await user.save();

    const verificationUrl = buildVerificationUrl(token);
    await sendVerificationEmail({
      to: user.email,
      name: user.name,
      verificationUrl,
    });

    return res.json({ message: 'Verification email sent' });
  } catch (error) {
    console.error('Resend verification error:', error);
    return res.status(500).json({ message: 'Unable to resend verification email' });
  }
};

export const getCurrentUser = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({ user: user.toJSON() });
  } catch (error) {
    console.error('Get current user error:', error);
    return res.status(500).json({ message: 'Unable to fetch user' });
  }
};

const parseBooleanLike = (value) => {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    return ['true', '1', 'yes', 'on'].includes(value.trim().toLowerCase());
  }
  if (typeof value === 'number') {
    return value === 1;
  }
  return false;
};

const SITE_LANGUAGES = ['en', 'de', 'fr', 'it', 'ru', 'ja'];

// PUT /api/auth/language { language } — the traveller's website language, used
// for the emails we send them. Called by the dashboard when it opens in a
// language different from the one on file.
export const updateLanguage = async (req, res) => {
  const { language } = req.body || {};
  if (!SITE_LANGUAGES.includes(language)) {
    return res.status(400).json({ message: 'Unsupported language.' });
  }
  try {
    await User.updateOne({ _id: req.user.id }, { $set: { language: language === 'en' ? null : language } });
    return res.json({ language });
  } catch (error) {
    console.error('Update language error:', error);
    return res.status(500).json({ message: 'Unable to save language.' });
  }
};

export const updateProfile = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  const {
    name,
    contactNumber,
    description,
    tripAdvisor,
    address,
    currentLatitude,
    currentLongitude,
    currentLocationLabel,
    currentTown,
    removeProfilePhoto,
    clearLocation,
    experienceYears,
    shareLiveLocation,
  } = req.body || {};

  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name !== undefined) {
      const trimmed = typeof name === 'string' ? name.trim() : '';
      if (!trimmed) {
        return res.status(400).json({ message: 'Name cannot be empty' });
      }
      user.name = trimmed;
    }

    if (contactNumber !== undefined) {
      user.contactNumber =
        typeof contactNumber === 'string' && contactNumber.trim() ? contactNumber.trim() : '';
    }

    if (req.body.serviceAreas !== undefined && user.role === USER_ROLES.DRIVER) {
      const areas = normalizeServiceAreas(req.body.serviceAreas);
      if (!areas.ok) {
        return res.status(400).json({ message: areas.message });
      }
      user.serviceAreas = areas.value;
    }

    if (address !== undefined) {
      if (user.role === USER_ROLES.DRIVER) {
        // Drivers choose their base town from a fixed list; an older typed value is
        // kept unchanged so saving other fields never fails.
        const base = normalizeDriverBase(address, user.address);
        if (!base.ok) {
          return res.status(400).json({ message: base.message });
        }
        user.address = base.value;
      } else {
        user.address =
          typeof address === 'string' && address.trim() ? address.trim() : '';
      }
    }

    if (user.role === USER_ROLES.DRIVER) {
      if (description !== undefined) {
        user.description =
          typeof description === 'string' && description.trim() ? description.trim() : '';
      }

      if (tripAdvisor !== undefined) {
        user.tripAdvisor =
          typeof tripAdvisor === 'string' && tripAdvisor.trim() ? tripAdvisor.trim() : '';
      }

      // "Available today" switch in the driver app. Off means the saved location
      // stops being published, so the driver drops off the traveller live map.
      // Vehicle date-range availability is untouched by this.
      if (shareLiveLocation !== undefined) {
        user.shareLiveLocation = parseBooleanLike(shareLiveLocation);
      }

      if (experienceYears !== undefined) {
        const numericYears = Number(experienceYears);
        if (!Number.isFinite(numericYears) || numericYears < 0 || numericYears > 60) {
          return res.status(400).json({ message: 'Experience years must be between 0 and 60.' });
        }
        user.experienceYears = Math.round(numericYears);
      }
    }

    // Handle profile photo upload
    if (req.file) {
      try {
        // Delete old profile photo from Cloudinary if it exists
        if (user.profilePhoto && cloudinaryService.isCloudinaryUrl(user.profilePhoto)) {
          try {
            await cloudinaryService.deleteAsset(user.profilePhoto, 'image');
          } catch (deleteError) {
            console.warn('Failed to delete old profile photo from Cloudinary:', deleteError.message);
            // Continue with upload even if delete fails
          }
        }

        // Upload new profile photo to Cloudinary
        const filename = cloudinaryService.generateUniqueFilename(`user-${user._id}`);
        const cloudinaryUrl = await cloudinaryService.uploadImage(
          req.file.buffer,
          'profiles',
          filename
        );
        user.profilePhoto = cloudinaryUrl;
      } catch (uploadError) {
        console.error('Profile photo upload error:', uploadError);
        return res.status(500).json({
          message: `Failed to upload profile photo: ${uploadError.message}`,
        });
      }
    } else if (parseBooleanLike(removeProfilePhoto)) {
      // Delete from Cloudinary if removing
      if (user.profilePhoto && cloudinaryService.isCloudinaryUrl(user.profilePhoto)) {
        try {
          await cloudinaryService.deleteAsset(user.profilePhoto, 'image');
        } catch (deleteError) {
          console.warn('Failed to delete profile photo from Cloudinary:', deleteError.message);
          // Continue with removal even if delete fails
        }
      }
      user.profilePhoto = undefined;
    }

    const wantsToClearLocation = parseBooleanLike(clearLocation);
    const hasLat = currentLatitude !== undefined && currentLatitude !== '';
    const hasLng = currentLongitude !== undefined && currentLongitude !== '';
    const hasLocationLabel =
      currentLocationLabel !== undefined && currentLocationLabel !== null;

    // An empty label with no saved pin (the app's profile form) has nothing to update.
    const hasPin = Number.isFinite(user.driverLocation?.latitude);
    const emptyLabelOnly = !hasLat && !hasLng && !hasPin && !String(currentLocationLabel ?? '').trim();

    // A typed place with no pin to attach it to ("Near Kandy city center") uses the town's.
    const typedTown =
      !hasLat && !hasLng && !hasPin ? matchLocation(currentLocationLabel)?.name : undefined;

    if (wantsToClearLocation) {
      user.driverLocation = undefined;
    } else if (currentTown || typedTown) {
      const pin = townPin(currentTown || typedTown, user.id);
      if (!pin) {
        return res.status(400).json({ message: 'Choose a town from the list.' });
      }
      const label = currentTown ? pin.label : currentLocationLabel.trim();
      user.driverLocation = { ...pin, label, updatedAt: new Date() };
    } else if ((hasLat || hasLng || hasLocationLabel) && !emptyLabelOnly) {
      // Renaming a pin that already has coordinates is allowed on its own; that is
      // the fallback when the app cannot read GPS but the driver still typed a place.
      const relabelOnly =
        !hasLat && !hasLng && hasLocationLabel && hasPin;

      if (!relabelOnly && (!hasLat || !hasLng)) {
        return res
          .status(400)
          .json({ message: 'Use your device location or choose your town, so we can place you on the map.' });
      }

      const latitude = relabelOnly ? user.driverLocation.latitude : Number(currentLatitude);
      const longitude = relabelOnly ? user.driverLocation.longitude : Number(currentLongitude);

      if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
        return res.status(400).json({ message: 'Latitude must be between -90 and 90.' });
      }
      if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
        return res.status(400).json({ message: 'Longitude must be between -180 and 180.' });
      }

      let label = typeof currentLocationLabel === 'string' ? currentLocationLabel.trim() : undefined;
      // The daily check-in sends only the device location: name it after the nearest town.
      if (!hasLocationLabel) {
        label = nearestTownName(latitude, longitude);
        if (!label) {
          return res.status(400).json({ message: 'You seem to be outside Sri Lanka. Choose your town from the list instead.' });
        }
      }

      user.driverLocation = {
        label: label || undefined,
        latitude,
        longitude,
        updatedAt: new Date(),
      };
    }

    await user.save();

    const responseUser = user.toJSON();
    if (responseUser.profilePhoto) {
      responseUser.profilePhoto = buildAssetUrl(responseUser.profilePhoto, req);
    }

    return res.json({
      message: 'Profile updated successfully.',
      user: responseUser,
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Unable to update profile' });
  }
};

export const updatePassword = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  const { currentPassword, password: nextPassword } = req.body || {};

  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    await user.setPassword(nextPassword);
    await user.save();

    return res.json({ message: 'Password updated successfully.' });
  } catch (error) {
    console.error('Update password error:', error);
    return res.status(500).json({ message: 'Unable to update password' });
  }
};

export const requestPasswordReset = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  const { email } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  try {
    const user = await User.findOne({ email: normalizedEmail });

    if (user) {
      const { token, hash, expires } = createPasswordResetToken();
      user.passwordResetToken = hash;
      user.passwordResetExpires = expires;
      await user.save();

      const resetUrl = buildPasswordResetUrl(token);
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
    }

    return res.json({
      message: 'If an account exists for that email, a reset link has been sent.',
    });
  } catch (error) {
    console.error('Password reset request error:', error);
    return res.status(500).json({ message: 'Unable to process password reset right now.' });
  }
};

export const resetPassword = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  const { token, password: nextPassword } = req.body || {};
  if (!token) {
    return res.status(400).json({ message: 'Reset token is required.' });
  }

  try {
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ message: 'Reset link is invalid or has expired.' });
    }

    await user.setPassword(nextPassword);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();

    sendPasswordChangedEmail({
      to: user.email,
      name: user.name,
    }).catch((error) => console.warn('Password change email failed:', error));

    return res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (error) {
    console.error('Password reset error:', error);
    return res.status(500).json({ message: 'Unable to reset password right now.' });
  }
};

// Self-serve erasure. Local accounts must re-enter their password; SSO accounts
// (travellers sign in through Asgardeo) have no password to check, so possession
// of a valid session is the confirmation.
export const deleteOwnAccount = async (req, res) => {
  const validationError = handleValidation(req, res);
  if (validationError) {
    return validationError;
  }

  const { password } = req.body || {};

  try {
    const user = await User.findById(req.user.id);
    if (!user || user.deletedAt) {
      return res.status(404).json({ message: 'Account not found.' });
    }

    if (user.passwordHash) {
      if (!password) {
        return res.status(400).json({ message: 'Enter your password to confirm deletion.' });
      }
      const passwordMatches = await user.comparePassword(password);
      if (!passwordMatches) {
        return res.status(401).json({ message: 'Password is incorrect.' });
      }
    }

    const summary = await anonymizeUser(user._id, { actorId: user._id });
    return res.json({
      message: 'Your account and personal details have been deleted.',
      deletedAt: summary.deletedAt,
    });
  } catch (error) {
    if (error.code === 'ACTIVE_BOOKINGS') {
      return res.status(409).json({ message: error.message, bookings: error.bookings });
    }
    if (error.code === 'ALREADY_DELETED') {
      return res.status(409).json({ message: error.message });
    }
    console.error('Delete own account error:', error);
    return res.status(500).json({ message: 'Unable to delete your account right now.' });
  }
};

