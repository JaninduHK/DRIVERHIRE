import express from 'express';
import { listPublicDrivers, getPublicDriverDetails } from '../controllers/driverDirectoryController.js';
import { listDriverReviews } from '../controllers/reviewController.js';

const router = express.Router();

router.get('/', listPublicDrivers);
router.get('/:id', getPublicDriverDetails);
// All approved reviews of the driver, including those of vehicles no longer listed.
router.get('/:id/reviews', listDriverReviews);

export default router;
