import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { API_BASE_URL } from '../api/client';
import { exchangeSsoCode } from '../api/account';
import type { AuthResponse } from '../types';

// Must match APP_SSO_REDIRECT on the server (backend/controllers/ssoController.js)
// and the "scheme" in app.json.
export const APP_REDIRECT = 'lkcarwithdriver://auth';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const base64Url = (bytes: Uint8Array) => {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out += B64[a >> 2];
    out += B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    if (b !== undefined) out += B64[((b & 15) << 2) | ((c ?? 0) >> 6)];
    if (c !== undefined) out += B64[c & 63];
  }
  return out;
};

const toBase64Url = (base64: string) => base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** Messages for the error codes the server puts on the redirect. */
const SSO_ERRORS: Record<string, string> = {
  account_role_conflict:
    'This email belongs to a driver or admin account. Use a different email for travelling, or use the driver app.',
  missing_email: 'Your sign-in did not share an email address. Please try another way to sign in.',
  email_not_verified: 'Please verify your email address with the sign-in provider, then try again.',
  sso_failed: 'Sign-in did not finish. Please try again.',
  expired_state: 'Sign-in took too long. Please try again.',
};

export class SignInCancelled extends Error {}

/**
 * Opens the website's Asgardeo sign-in in an in-app browser. The server sends
 * the browser back to lkcarwithdriver://auth?xc=CODE, and only this app (holding
 * the PKCE verifier) can swap that code for tokens.
 */
export async function signInWithBrowser(): Promise<AuthResponse> {
  const verifier = base64Url(Crypto.getRandomBytes(32));
  const challenge = toBase64Url(
    await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
      encoding: Crypto.CryptoEncoding.BASE64,
    })
  );

  const url = `${API_BASE_URL}/auth/sso/login?client=app&code_challenge=${challenge}&lang=en`;
  const result = await WebBrowser.openAuthSessionAsync(url, APP_REDIRECT);

  if (result.type !== 'success' || !result.url) {
    throw new SignInCancelled('cancelled');
  }

  const query = result.url.split('?')[1] ?? '';
  const params = new URLSearchParams(query);
  const error = params.get('error');
  if (error) {
    throw new Error(SSO_ERRORS[error] ?? SSO_ERRORS.sso_failed);
  }
  const code = params.get('xc');
  if (!code) {
    throw new Error(SSO_ERRORS.sso_failed);
  }
  return exchangeSsoCode(code, verifier);
}
