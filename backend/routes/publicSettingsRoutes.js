import express from 'express';
import { getSetting, SETTING_KEYS } from '../models/Setting.js';
import { normalizeAppVersions } from '../utils/appVersions.js';

const router = express.Router();

/**
 * Unauthenticated read of the handful of flags the public site needs (the quote
 * form cannot reach /api/admin/settings). Every field is listed explicitly — the
 * settings store also holds platform bank details, so this must never spread it.
 */
router.get('/public', async (_req, res) => {
  try {
    const briefDriverTypeSelection =
      (await getSetting(SETTING_KEYS.BRIEF_DRIVER_TYPE_SELECTION, true)) !== false;
    return res.json({ settings: { briefDriverTypeSelection } });
  } catch (error) {
    console.error('Public settings error:', error);
    // Fail open to the default so the quote form still renders.
    return res.json({ settings: { briefDriverTypeSelection: true } });
  }
});

// The driver app asks this when it opens, before login. Below `min` it must update;
// below `latest` it is offered the update. Blank values mean no restriction.
router.get('/app-version', async (_req, res) => {
  try {
    res.set('Cache-Control', 'no-store');
    return res.json(normalizeAppVersions(await getSetting(SETTING_KEYS.APP_VERSIONS, {})));
  } catch (error) {
    console.error('App version error:', error);
    return res.json(normalizeAppVersions({}));
  }
});

export default router;
