import express from 'express';
import { ssoLogin, ssoCallback, ssoExchange, ssoLogout } from '../controllers/ssoController.js';
import { ssoAppLogin } from '../controllers/ssoAppLoginController.js';

const router = express.Router();

router.get('/login', ssoLogin);
router.get('/callback', ssoCallback);
router.post('/exchange', ssoExchange);
// Traveller app: email + password inside the app (Asgardeo app-native authentication).
router.post('/app-login', ssoAppLogin);
router.get('/logout', ssoLogout);

export default router;
