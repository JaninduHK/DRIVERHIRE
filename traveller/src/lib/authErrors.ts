// Turns sign-in, sign-up and password-reset failures into guidance: a short title,
// what happened and what to do, the field it belongs to, and buttons for the next step.
// Server codes: backend/controllers/ssoAppLoginController.js (sign-in) and
// Asgardeo's flow engine (sign-up / reset, see src/api/flow.ts).
import { ApiError } from '../api/client';
import { FlowError } from '../api/flow';

export type AuthAction = 'reset' | 'signin' | 'register' | 'google' | 'browser' | 'retry';
export type AuthFieldName = 'name' | 'email' | 'mobile' | 'password';

export interface AuthHelp {
  title: string;
  message: string;
  /** Show the message under this field instead of in a box. */
  field?: AuthFieldName;
  actions?: AuthAction[];
  /** Amber "heads up" instead of red "error" (nothing is wrong with what they typed). */
  tone?: 'error' | 'warning';
}

const isNetworkError = (err: unknown) =>
  !(err instanceof ApiError) &&
  !(err instanceof FlowError && err.code) &&
  err instanceof Error &&
  /network|fetch|connection|timed? ?out|internet/i.test(err.message);

const OFFLINE: AuthHelp = {
  title: 'No internet connection',
  message: 'Check your Wi-Fi or mobile data, then try again.',
  actions: ['retry'],
  tone: 'warning',
};

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Field checks shared by the three screens. Returns null when the value is fine. */
export const checkEmail = (value: string): AuthHelp | null => {
  const v = value.trim();
  if (!v) return { title: '', field: 'email', message: 'Enter your email address.' };
  if (/\s/.test(v)) return { title: '', field: 'email', message: 'Email addresses cannot contain spaces.' };
  if (!v.includes('@')) return { title: '', field: 'email', message: 'This is missing an @, like name@example.com.' };
  if (!EMAIL_RE.test(v)) return { title: '', field: 'email', message: 'Check the email address, like name@example.com.' };
  return null;
};

/** Sign-in with email and password (POST /auth/sso/app-login). */
export function signInHelp(err: unknown, email: string): AuthHelp {
  if (isNetworkError(err)) return OFFLINE;
  const e = email.trim().toLowerCase();
  if (!(err instanceof ApiError)) {
    return { title: 'Sign-in did not work', message: 'Please try again in a moment.', actions: ['retry'] };
  }
  const remaining = Number(err.data?.remainingAttempts);
  const locked = /lock/i.test(err.message);

  switch (err.code) {
    case 'invalid_email':
      return { title: '', field: 'email', message: 'Check the email address, like name@example.com.' };
    case 'missing_password':
      return { title: '', field: 'password', message: 'Enter your password.' };
    case 'invalid_credentials':
      if (locked) {
        return {
          title: 'Account locked for now',
          message: 'There were too many wrong passwords on this account. Wait a few minutes and try again, or reset your password.',
          actions: ['reset'],
        };
      }
      return {
        title: 'Email or password is wrong',
        message: [
          'Check both and try again. Passwords are case-sensitive.',
          Number.isFinite(remaining) && remaining > 0 && remaining <= 3
            ? `${remaining} ${remaining === 1 ? 'try' : 'tries'} left before the account is locked for a while.`
            : null,
          'Signed up with Google? You have no password here: use Continue with Google.',
        ]
          .filter(Boolean)
          .join(' '),
        actions: ['reset', 'google'],
      };
    case 'too_many_attempts':
      return {
        title: 'Too many attempts',
        message: 'For your safety, sign-in is paused for about 15 minutes. You can reset your password now if you forgot it.',
        actions: ['reset'],
        tone: 'warning',
      };
    case 'email_not_verified':
      return {
        title: 'Confirm your email first',
        message: `Open the confirmation link we sent to ${e || 'your email'} when you signed up, then sign in. Can't find it? Check your spam or junk folder.`,
        tone: 'warning',
      };
    case 'account_role_conflict':
      return {
        title: 'This email is a driver account',
        message: `${e || 'This email'} is registered as a driver. Use the CarWithDriver driver app, or create a traveller account with a different email.`,
        actions: ['register'],
        tone: 'warning',
      };
    case 'missing_email':
      return { title: 'No email on this account', message: 'Your account has no email address. Contact us and we will sort it out.' };
    case 'app_login_unavailable':
      return {
        title: 'Email sign-in is paused',
        message: 'Sign in in the browser instead. It uses the same email and password.',
        actions: ['browser'],
        tone: 'warning',
      };
    case 'extra_step_required':
      return {
        title: 'One more step needed',
        message: 'Your account uses an extra sign-in step, like a code. Finish signing in in the browser.',
        actions: ['browser'],
        tone: 'warning',
      };
  }
  if (err.status === 404) {
    return {
      title: 'Email sign-in is not available yet',
      message: 'Sign in in the browser instead. It uses the same email and password.',
      actions: ['browser'],
      tone: 'warning',
    };
  }
  return {
    title: 'We could not sign you in',
    message: 'Something went wrong on our side. Try again in a minute. If it keeps happening, sign in in the browser.',
    actions: ['retry', 'browser'],
  };
}

/** Sign-up through Asgardeo's REGISTRATION flow. */
export function signUpHelp(err: unknown): AuthHelp {
  if (isNetworkError(err)) return OFFLINE;
  const code = err instanceof FlowError ? err.code : undefined;
  const text = err instanceof Error ? err.message : '';
  switch (code) {
    case 'FEE-60001':
      return {
        title: 'You already have an account',
        message: 'This email is already registered. Sign in, or reset your password if you forgot it.',
        actions: ['signin', 'reset'],
        tone: 'warning',
      };
    case 'FEE-60004':
      return {
        title: 'Details already in use',
        message: 'Your email or mobile number is used by another account. Sign in to that account, or use a different mobile number.',
        field: undefined,
        actions: ['signin', 'reset'],
        tone: 'warning',
      };
    case 'FEE-60005':
      return {
        title: 'We could not create your account',
        message:
          'This email may already have an account, for example from the website or Google. Sign in or reset your password. New here? Check that your mobile number is right and not used on another account.',
        actions: ['signin', 'reset'],
        tone: 'warning',
      };
    case 'FEE-60003':
    case 'FEE-60007':
      return { title: '', field: 'password', message: text || 'Choose a different password.' };
    case 'FE-60001':
      return { title: 'This took too long', message: 'Your sign-up timed out. Tap Create account again.', actions: ['retry'], tone: 'warning' };
  }
  if (/password/i.test(text)) return { title: '', field: 'password', message: text };
  if (/mobile|phone/i.test(text)) return { title: '', field: 'mobile', message: text };
  if (/email/i.test(text) && !/already/i.test(text)) return { title: '', field: 'email', message: text };
  return {
    title: 'We could not create your account',
    message: 'Please try again. If it keeps happening, sign up in the browser instead.',
    actions: ['retry', 'browser'],
  };
}

/** Password reset through Asgardeo's PASSWORD_RECOVERY flow. */
export function resetHelp(err: unknown): AuthHelp {
  if (isNetworkError(err)) return OFFLINE;
  const code = err instanceof FlowError ? err.code : undefined;
  if (code === 'FE-60001') {
    return { title: 'This took too long', message: 'The reset timed out. Tap Send reset link again.', actions: ['retry'], tone: 'warning' };
  }
  return {
    title: 'We could not send the reset email',
    message: 'Try again in a minute. If it keeps happening, reset your password in the browser.',
    actions: ['retry', 'browser'],
  };
}

/** Steps the app cannot show (redirects, passkeys) in the middle of a flow. */
export const BROWSER_STEP: AuthHelp = {
  title: 'Finish in the browser',
  message: 'This step can only be done on the secure web page. Your details stay the same.',
  actions: ['browser'],
  tone: 'warning',
};
