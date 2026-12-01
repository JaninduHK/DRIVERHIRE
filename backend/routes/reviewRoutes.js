import express from 'express';
import {
  listLatestReviews,
  listPublicReviews,
  getReviewInvite,
  createReviewFromToken,
} from '../controllers/reviewController.js';
import { conditionalGuestReviewImageUpload } from '../middleware/cloudinaryUpload.js';

const router = express.Router();

// Public: latest approved reviews across all vehicles (homepage carousel).
router.get('/latest', listLatestReviews);

// Public: all approved reviews with paging, filters and the rating summary (/reviews page).
router.get('/', listPublicReviews);

// Public, token-authenticated: opened straight from the post-trip review email so
// the traveller does not have to sign in. See reviewController for why.
router.get('/invite/:token', getReviewInvite);
router.post('/invite/:token', conditionalGuestReviewImageUpload, createReviewFromToken);

export default router;
