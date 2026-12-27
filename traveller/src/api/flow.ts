// Asgardeo Flow Execution API: runs the sign-up and password-reset flows built
// in the Asgardeo console (Flows) straight from the app, with no browser.
// The endpoint is open by design (no client secret), so the app calls it directly.
// Docs: https://wso2.com/asgardeo/docs/guides/flows/flow-execution-api/
//
// The console owns the steps. We read each step's fields and buttons from the
// response instead of hard-coding ids, so editing a flow in the console does not
// break the app. Anything the app cannot show (social buttons, redirects,
// passkeys) is reported as `unsupported` and the screen offers the browser.

const FLOW_URL = 'https://api.asgardeo.io/t/carwithdriversso/api/server/v1/flow/execute';

export type FlowType = 'REGISTRATION' | 'PASSWORD_RECOVERY';

export interface FlowComponent {
  id: string;
  type: string;
  variant?: string;
  actionId?: string;
  config?: {
    identifier?: string;
    label?: string;
    placeholder?: string;
    hint?: string;
    required?: boolean;
    text?: string;
    type?: string;
  };
  components?: FlowComponent[];
}

export interface FlowInput {
  identifier: string;
  label: string;
  placeholder?: string;
  hint?: string;
  required: boolean;
  variant: string;
}

export interface FlowStep {
  flowId: string;
  /** COMPLETE: the flow finished (account created / reset link sent). */
  complete: boolean;
  /** The step needs something only the browser can do. */
  unsupported: boolean;
  /** A message-only step (for example "We sent you an email"): nothing to fill in or press. */
  info: boolean;
  /** Raw step type from Asgardeo (VIEW, REDIRECTION, ...). */
  type?: string;
  inputs: FlowInput[];
  /** The main (PRIMARY) button's action; falls back to the first plain button. */
  actionId?: string;
  actionLabel?: string;
  /** Headings and plain texts of the step, in order (rich text is stripped of tags). */
  texts: string[];
}

export class FlowError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

const ERROR_TEXT: Record<string, string> = {
  'FE-60001': 'This took too long and timed out. Please try again.',
  // Sign-up errors from Asgardeo's user provisioning step (wso2-extensions/identity-governance
  // UserProvisioningExecutor). 60005 is also what Asgardeo shows for an email that is already
  // registered: it hides which emails have accounts.
  'FEE-60001': 'An account with this email already exists. Sign in, or reset your password if you forgot it.',
  'FEE-60004': 'These details are already used by another account. Check your email and mobile number.',
  'FEE-60005':
    'We could not create an account with these details. If you have used this email before, sign in or reset your password. Otherwise, check your mobile number.',
};

/** Sign-up errors where the email may already have an account. */
export const ACCOUNT_MAY_EXIST = new Set(['FEE-60001', 'FEE-60004', 'FEE-60005']);

const stripHtml = (html: string) =>
  html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();

function walk(list: FlowComponent[] | undefined, visit: (c: FlowComponent) => void) {
  for (const c of list ?? []) {
    visit(c);
    walk(c.components, visit);
  }
}

function parseStep(json: any): FlowStep {
  const flowId = String(json?.flowId ?? '');
  const complete = json?.flowStatus === 'COMPLETE';
  const step: FlowStep = { flowId, complete, unsupported: false, info: false, type: json?.type, inputs: [], texts: [] };
  if (complete) return step;
  if (json?.type !== 'VIEW') {
    step.unsupported = true;
    return step;
  }

  const buttons: FlowComponent[] = [];
  walk(json?.data?.components, (c) => {
    if (c.type === 'INPUT' && c.config?.identifier) {
      step.inputs.push({
        identifier: c.config.identifier,
        label: c.config.label || c.config.placeholder || c.config.identifier,
        placeholder: c.config.placeholder,
        hint: c.config.hint || undefined,
        required: Boolean(c.config.required),
        variant: (c.variant || c.config.type || 'TEXT').toUpperCase(),
      });
    } else if (c.type === 'BUTTON' && c.actionId) {
      buttons.push(c);
    } else if (c.type === 'TYPOGRAPHY' && c.config?.text) {
      step.texts.push(c.config.text);
    } else if (c.type === 'RICH_TEXT' && c.config?.text) {
      // Skip the "Already have an account? Sign in" style links: the app has its own.
      if (!/<a\s/i.test(c.config.text)) {
        const text = stripHtml(c.config.text);
        if (text) step.texts.push(text);
      }
    }
  });

  const main =
    buttons.find((b) => (b.variant || '').toUpperCase() === 'PRIMARY') ??
    buttons.find((b) => !['SOCIAL', 'LINK', 'TEXT'].includes((b.variant || '').toUpperCase()));
  step.actionId = main?.actionId;
  step.actionLabel = main?.config?.text;
  if (!step.actionId) {
    // Only text (no fields, no button) is a message to show, like "check your email".
    if (step.inputs.length === 0) step.info = true;
    // Fields but no button: the app cannot move this flow on.
    else step.unsupported = true;
  }
  return step;
}

async function call(body: Record<string, unknown>): Promise<FlowStep> {
  let res: Response;
  try {
    res = await fetch(FLOW_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new FlowError('No connection. Check your internet and try again.');
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // fall through
  }
  if (!res.ok) {
    let code = json?.code ? String(json.code) : undefined;
    // The engine may wrap the provisioning error in its own code; recognise it by its text too.
    if (!(code && ERROR_TEXT[code]) && /error while provisioning user/i.test(`${json?.message ?? ''} ${json?.description ?? ''}`)) {
      code = 'FEE-60005';
    } else if (!(code && ERROR_TEXT[code]) && /username already exists/i.test(`${json?.message ?? ''}`)) {
      code = 'FEE-60001';
    }
    const text =
      (code && ERROR_TEXT[code]) ||
      (typeof json?.description === 'string' && !/flow id/i.test(json.description) ? json.description : null) ||
      (typeof json?.message === 'string' ? json.message : null) ||
      'Something went wrong. Please try again.';
    if (__DEV__) console.log('[flow] error', res.status, code, json?.message);
    throw new FlowError(text, code);
  }
  const step = parseStep(json);
  if (__DEV__) {
    // Shape only (never values): helps when the console's flow changes.
    console.log('[flow]', body.flowType ?? 'continue', {
      status: json?.flowStatus,
      type: step.type,
      inputs: step.inputs.map((i) => i.identifier),
      action: step.actionId ?? null,
      texts: step.texts,
    });
  }
  return step;
}

export const startFlow = (flowType: FlowType) => call({ flowType });

export const continueFlow = (flowId: string, actionId: string, inputs: Record<string, string>) =>
  call({ flowId, actionId, inputs });

/** Claim ids used by our Asgardeo sign-up and recovery forms. */
export const CLAIM = {
  name: 'http://wso2.org/claims/fullname',
  givenName: 'http://wso2.org/claims/givenname',
  lastName: 'http://wso2.org/claims/lastname',
  email: 'http://wso2.org/claims/emailaddress',
  username: 'http://wso2.org/claims/username',
  mobile: 'http://wso2.org/claims/mobile',
  password: 'password',
} as const;

/** Password rules of the Asgardeo sign-up form (8-64, upper, lower, number). */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (pw.length > 64) return 'Use 64 characters or fewer.';
  if (!/[A-Z]/.test(pw)) return 'Add at least one capital letter.';
  if (!/[a-z]/.test(pw)) return 'Add at least one lowercase letter.';
  if (!/[0-9]/.test(pw)) return 'Add at least one number.';
  return null;
}
