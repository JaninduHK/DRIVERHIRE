import * as client from 'openid-client';
import User, { AUTH_PROVIDERS, USER_ROLES } from '../models/User.js';
import { generateAccessToken } from '../utils/jwt.js';
import getAsgardeoConfig from '../utils/asgardeoClient.js';
import { issueRefreshToken } from '../utils/refreshToken.js';
import { TRAVELLER_FALLBACK_NAME, displayNameFromClaims } from './ssoController.js';

/**
 * In-app email + password sign-in for the traveller app (no browser).
 *
 * Uses Asgardeo's app-native authentication: an authorization request with
 * response_mode=direct returns a flow as JSON, the email and password go to
 * /oauth2/authn, and the authorization code that comes back is exchanged on the
 * server with the client secret, as in ssoCallback. Passwords stay in Asgardeo;
 * nothing here stores them or writes them to the logs.
 *
 * Needs "Enable app-native authentication API" on the Asgardeo application
 * (Advanced tab). Until it is on, this answers 503 with code
 * app_login_unavailable and the app falls back to the browser sign-in.
 *
 * The website's sign-in (ssoLogin / ssoCallback / ssoExchange) does not use this file.
 */

const REQUEST_TIMEOUT_MS = 15000;

// ---- Simple attempt limits (Asgardeo also locks accounts after repeated failures).
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 30;
const MAX_PER_EMAIL = 8;
const attempts = new Map(); // key -> { count, resetAt }

const hit = (key, max) => {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
};

// Keeps the map from growing forever.
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of attempts) if (entry.resetAt <= now) attempts.delete(key);
}, WINDOW_MS).unref();

class AppLoginError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const unavailable = () =>
  new AppLoginError(503, 'app_login_unavailable', 'Email sign-in is not available right now. Continue in the browser instead.');

// Our Asgardeo application is a confidential client, so the first app-native
// request must carry client authentication (HTTP Basic, RFC 6749 section 2.3.1).
// Without it Asgardeo answers 401. The later /authn call is tied to the flowId.
const clientBasicAuth = (clientId, clientSecret) =>
  `Basic ${Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(clientSecret)}`).toString('base64')}`;

const postAsgardeo = async (url, { form, json, authorization }) => {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json',
      ...(authorization ? { Authorization: authorization } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : JSON.stringify(json),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { ok: response.ok, status: response.status, data };
};

const isPasswordAuthenticator = (a) =>
  Array.isArray(a?.requiredParams) && a.requiredParams.includes('username') && a.requiredParams.includes('password');

const errorMessages = (step) => (Array.isArray(step?.messages) ? step.messages.filter((m) => m?.type === 'ERROR') : []);

/** Same account rules as ssoCallback: travellers only, link or create by email. */
const findOrCreateTraveller = async (claims, lang) => {
  const email = claims?.email;
  if (!email) throw new AppLoginError(400, 'missing_email', 'Your account has no email address. Contact us for help.');
  if (claims.email_verified === false) {
    throw new AppLoginError(403, 'email_not_verified', 'Confirm your email address first, then sign in.');
  }

  const normalizedEmail = email.toLowerCase();
  let user = await User.findOne({ email: normalizedEmail });

  if (user && user.role !== USER_ROLES.GUEST) {
    throw new AppLoginError(403, 'account_role_conflict', 'This email belongs to a driver account. Use the driver app to sign in.');
  }

  const claimedName = displayNameFromClaims(claims);

  if (user) {
    if (claimedName && user.name === normalizedEmail.split('@')[0]) user.name = claimedName;
    if (!user.asgardeoSub) {
      user.asgardeoSub = claims.sub;
      user.authProvider = AUTH_PROVIDERS.ASGARDEO;
      if (!user.isVerified) {
        user.isVerified = true;
        user.verificationToken = undefined;
        user.verificationTokenExpires = undefined;
      }
    }
    if (user.isModified()) await user.save();
    return user;
  }

  return User.create({
    name: claimedName || TRAVELLER_FALLBACK_NAME,
    email: normalizedEmail,
    asgardeoSub: claims.sub,
    authProvider: AUTH_PROVIDERS.ASGARDEO,
    role: USER_ROLES.GUEST,
    isVerified: true,
    language: lang || null,
  });
};

const LANGS = new Set(['de', 'fr', 'it', 'ru', 'ja']);

export const ssoAppLogin = async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const lang = LANGS.has(req.body?.lang) ? req.body.lang : null;

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ code: 'invalid_email', message: 'Enter a valid email address.' });
  }
  if (!password || password.length > 256) {
    return res.status(400).json({ code: 'missing_password', message: 'Enter your password.' });
  }

  if (!hit(`ip:${req.ip}`, MAX_PER_IP) || !hit(`email:${email.toLowerCase()}`, MAX_PER_EMAIL)) {
    return res.status(429).json({ code: 'too_many_attempts', message: 'Too many sign-in attempts. Wait 15 minutes and try again.' });
  }

  try {
    let config;
    try {
      config = await getAsgardeoConfig();
    } catch (error) {
      console.error('App sign-in: Asgardeo config unavailable:', error?.message);
      throw unavailable();
    }
    const meta = config.serverMetadata();
    const redirectUri = process.env.ASGARDEO_REDIRECT_URI;
    if (!meta.authorization_endpoint || !redirectUri) throw unavailable();

    const codeVerifier = client.randomPKCECodeVerifier();
    const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
    const state = client.randomState();

    // 1. Start the flow. Asgardeo answers with JSON instead of a redirect.
    const clientId = config.clientMetadata().client_id;
    const clientSecret = process.env.ASGARDEO_CLIENT_SECRET;
    if (!clientId || !clientSecret) throw unavailable();
    const start = await postAsgardeo(meta.authorization_endpoint, {
      authorization: clientBasicAuth(clientId, clientSecret),
      form: {
        client_id: clientId,
        response_type: 'code',
        response_mode: 'direct',
        redirect_uri: redirectUri,
        scope: 'openid email profile',
        state,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256',
      },
    });

    const flowId = start.data?.flowId;
    const authenticator = (start.data?.nextStep?.authenticators || []).find(isPasswordAuthenticator);
    if (!start.ok || !flowId || !authenticator?.authenticatorId) {
      // Usually app-native authentication is not switched on for the application yet.
      console.warn('App sign-in: flow did not start', {
        status: start.status,
        code: start.data?.code,
        message: start.data?.message,
        flowStatus: start.data?.flowStatus,
      });
      throw unavailable();
    }

    // 2. Send the email and password.
    const authnHref = (start.data.links || []).find((l) => l?.name === 'authentication')?.href;
    const authnUrl = authnHref ? new URL(authnHref, meta.authorization_endpoint).href : new URL('authn', meta.authorization_endpoint).href;
    const step = await postAsgardeo(authnUrl, {
      json: { flowId, selectedAuthenticator: { authenticatorId: authenticator.authenticatorId, params: { username: email, password } } },
    });

    if (step.data?.flowStatus !== 'SUCCESS_COMPLETED' || !step.data?.authData?.code) {
      if (!step.ok) {
        console.warn('App sign-in: authn error', { status: step.status, code: step.data?.code, message: step.data?.message });
        throw new AppLoginError(502, 'sign_in_failed', 'Could not sign you in right now. Please try again.');
      }
      const next = step.data?.nextStep;
      const errors = errorMessages(next);
      const wrongPassword = errors.find((m) => m.messageId === 'msg_invalid_un_pw');
      if (wrongPassword || (next?.authenticators || []).some(isPasswordAuthenticator)) {
        const remaining = wrongPassword?.context?.find?.((c) => c?.key === 'remainingAttempts')?.value;
        const other = !wrongPassword && errors[0]?.message;
        throw new AppLoginError(401, 'invalid_credentials', other || 'Wrong email or password.', remaining ? { remainingAttempts: Number(remaining) } : {});
      }
      if (step.data?.flowStatus === 'INCOMPLETE' && next) {
        // A second step (for example a one-time code) is set up for this account.
        throw new AppLoginError(409, 'extra_step_required', 'Your account needs an extra sign-in step. Continue in the browser to finish.');
      }
      console.warn('App sign-in: unexpected flow state', { flowStatus: step.data?.flowStatus, messages: errors.map((m) => m.messageId) });
      throw new AppLoginError(401, 'sign_in_failed', errors[0]?.message || 'Could not sign you in. Check your details and try again.');
    }

    // 3. Exchange the code on the server (client secret + PKCE), like ssoCallback.
    const callbackUrl = new URL(redirectUri);
    callbackUrl.searchParams.set('code', step.data.authData.code);
    callbackUrl.searchParams.set('state', step.data.authData.state || state);
    const tokens = await client.authorizationCodeGrant(config, callbackUrl, {
      pkceCodeVerifier: codeVerifier,
      expectedState: state,
    });

    const user = await findOrCreateTraveller(tokens.claims(), lang);
    attempts.delete(`email:${email.toLowerCase()}`);

    const token = generateAccessToken(user);
    const refreshToken = await issueRefreshToken(user);
    return res.json({ token, refreshToken, user: user.toJSON() });
  } catch (error) {
    if (error instanceof AppLoginError) {
      return res.status(error.status).json({ code: error.code, message: error.message, ...error.extra });
    }
    console.error('App sign-in error:', error?.message || error);
    return res.status(502).json({ code: 'sign_in_failed', message: 'Could not sign you in right now. Please try again.' });
  }
};

export default ssoAppLogin;
