import { apiRequest } from './client';
import type { AuthResponse, User } from '../types';

export const getMe = () => apiRequest<{ user: User } | User>('/auth/me');

export const logoutSession = (refreshToken?: string | null) =>
  apiRequest<{ success: boolean }>('/auth/logout', { method: 'POST', auth: false, body: { refreshToken } });

/** Finish app sign-in: swap the one-time code from the redirect for tokens (PKCE). */
/** Email + password inside the app (Asgardeo app-native sign-in on the server). */
export const passwordSignIn = (email: string, password: string) =>
  apiRequest<AuthResponse>('/auth/sso/app-login', {
    method: 'POST',
    auth: false,
    body: { email, password },
  });

export const exchangeSsoCode = (code: string, codeVerifier: string) =>
  apiRequest<AuthResponse>('/auth/sso/exchange', {
    method: 'POST',
    auth: false,
    body: { code, code_verifier: codeVerifier },
  });

export const updateProfile = (fields: { name?: string; contactNumber?: string; address?: string }) => {
  // The endpoint is multipart-aware but accepts plain fields too.
  const form = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    if (value != null) form.append(key, value);
  });
  return apiRequest<{ user: User } | User>('/auth/profile', { method: 'PUT', body: form });
};

export const deleteOwnAccount = () =>
  apiRequest<{ message: string }>('/auth/account', { method: 'DELETE', body: {} });

export const registerPushToken = (token: string) =>
  apiRequest('/auth/push-token', { method: 'POST', body: { token } });

export const unregisterPushToken = (token: string) =>
  apiRequest('/auth/push-token', { method: 'DELETE', body: { token } });
