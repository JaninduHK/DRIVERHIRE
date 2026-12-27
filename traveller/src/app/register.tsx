import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { useAuth } from '../auth/AuthContext';
import { updateProfile } from '../api/account';
import { SignInCancelled } from '../lib/sso';
import { CLAIM, FlowError, continueFlow, passwordProblem, startFlow, type FlowStep } from '../api/flow';
import { BROWSER_STEP, checkEmail, signUpHelp, type AuthAction, type AuthFieldName, type AuthHelp } from '../lib/authErrors';
import { Btn, Card } from '../components/ui';
import { AuthDivider, AuthField, AuthNotice, AuthScreen, AuthSwitch, AuthTerms, FlowFields, PasswordChecklist } from '../components/AuthKit';
import { colors } from '../theme/colors';

type FieldErrors = Partial<Record<AuthFieldName, string>>;
const KNOWN = new Set<string>(Object.values(CLAIM));

/** "+44 7700-900 123" → "+447700900123" (what the sign-up form accepts). */
const normalisePhone = (raw: string) => {
  const digits = raw.replace(/[^\d+]/g, '');
  return digits.startsWith('+') ? `+${digits.slice(1).replace(/\+/g, '')}` : digits.replace(/\+/g, '');
};

export default function Register() {
  const router = useRouter();
  const { signIn, signInWithPassword, refreshUser } = useAuth();
  const { reason, via } = useLocalSearchParams<{ reason?: string; via?: string }>();
  // Opened from the sign-in screen (it sits underneath) or straight from a tab's sign-in panel.
  const fromSignIn = via === 'sign-in';
  const leave = () => {
    if (router.canDismiss()) router.dismiss(fromSignIn ? 2 : 1);
    else router.replace('/');
  };

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [extra, setExtra] = useState<Record<string, string>>({});
  const emailRef = useRef<TextInput>(null);
  const mobileRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  // The sign-up form as the Asgardeo console defines it: which fields it asks for.
  const [form, setForm] = useState<FlowStep | null>(null);
  // A later step of the flow (for example a code sent by email).
  const [next, setNext] = useState<FlowStep | null>(null);
  const [nextValues, setNextValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<'submit' | 'browser' | null>(null);
  const [help, setHelp] = useState<AuthHelp | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [tried, setTried] = useState(false);
  const [offerBrowser, setOfferBrowser] = useState(false);
  const [created, setCreated] = useState(false);

  const show = (h: AuthHelp | null) => {
    if (h?.field) {
      setFieldErrors({ [h.field]: h.message });
      setHelp(null);
    } else {
      setHelp(h);
    }
  };
  const clearField = (f: AuthFieldName) => fieldErrors[f] && setFieldErrors((e) => ({ ...e, [f]: undefined }));

  useEffect(() => {
    startFlow('REGISTRATION')
      .then((s) => {
        setForm(s);
        if (s.unsupported) setOfferBrowser(true);
      })
      .catch(() => {
        // Retried on submit.
      });
  }, []);

  const has = (id: string) => !form || form.inputs.some((i) => i.identifier === id);
  const askName = has(CLAIM.name) || has(CLAIM.givenName);
  const askMobile = has(CLAIM.mobile);
  // Required fields the app has no fixed box for (added in the console later).
  const unknownInputs = form?.inputs.filter((i) => !KNOWN.has(i.identifier)) ?? [];

  const valuesFor = (step: FlowStep) => {
    const e = email.trim().toLowerCase();
    const full = name.trim().replace(/\s+/g, ' ');
    const [first, ...rest] = full.split(' ');
    const known: Record<string, string> = {
      [CLAIM.name]: full,
      [CLAIM.givenName]: first ?? '',
      [CLAIM.lastName]: rest.join(' ') || first || '',
      [CLAIM.email]: e,
      [CLAIM.username]: e,
      [CLAIM.mobile]: normalisePhone(mobile),
      [CLAIM.password]: password,
    };
    const out: Record<string, string> = {};
    for (const input of step.inputs) {
      const v = KNOWN.has(input.identifier) ? known[input.identifier] : (extra[input.identifier] ?? '').trim();
      if (v) out[input.identifier] = v;
    }
    return out;
  };

  const validate = (): { fields: FieldErrors; other?: string } => {
    const fields: FieldErrors = {};
    const n = name.trim();
    if (askName) {
      if (!n) fields.name = 'Enter your full name, as drivers will see it.';
      else if (n.length < 2) fields.name = 'Enter your full name.';
      else if (/\d/.test(n)) fields.name = 'Names cannot contain numbers.';
    }
    const emailProblem = checkEmail(email);
    if (emailProblem) fields.email = emailProblem.message;
    if (askMobile) {
      const raw = mobile.trim();
      const digits = normalisePhone(raw).replace('+', '');
      if (!raw) fields.mobile = 'Enter your mobile number, so your driver can reach you once a booking is confirmed.';
      else if (!raw.startsWith('+') && !raw.startsWith('00')) fields.mobile = 'Start with your country code, like +44 for the UK or +94 for Sri Lanka.';
      else if (digits.length < 8) fields.mobile = 'This number looks too short. Check it, including the country code.';
      else if (digits.length > 15) fields.mobile = 'This number looks too long. Check it, including the country code.';
    }
    const pw = passwordProblem(password);
    if (pw) fields.password = 'Your password does not meet the rules below yet.';
    const missing = unknownInputs.find((i) => i.required && !(extra[i.identifier] ?? '').trim());
    return { fields, other: missing ? `Enter ${missing.label.toLowerCase()}.` : undefined };
  };

  // Account made: sign in with the same email and password, then return to where sign-in was asked for.
  const finish = async () => {
    const e = email.trim().toLowerCase();
    try {
      await signInWithPassword(e, password);
    } catch {
      // Email confirmation pending, or email sign-in not live yet: show the "check your email" screen.
      setCreated(true);
      return;
    }
    const phone = normalisePhone(mobile);
    if (phone) {
      try {
        await updateProfile({ contactNumber: phone });
        await refreshUser();
      } catch {
        // They can add it later in Profile.
      }
    }
    leave();
  };

  const handle = async (step: FlowStep) => {
    if (step.complete) return finish();
    if (step.unsupported) {
      setOfferBrowser(true);
      show(BROWSER_STEP);
      return;
    }
    // The sign-up form again means the server refused something: stay on the form.
    if (step.inputs.some((i) => i.identifier === CLAIM.password)) {
      setForm(step);
      const said = step.texts.filter((t) => !/^sign ?up$/i.test(t.trim()));
      show({
        title: 'Check your details',
        message: said[0] || 'Something in the form was not accepted. Check each field and try again.',
        tone: 'warning',
      });
      return;
    }
    setNext(step);
    setNextValues({});
  };

  const back = () => {
    if (!next) return router.back();
    setNext(null);
    setHelp(null);
    startFlow('REGISTRATION').then(setForm).catch(() => setForm(null));
  };

  const submit = async () => {
    setTried(true);
    const { fields, other } = validate();
    setFieldErrors(fields);
    if (Object.keys(fields).length || other) {
      setHelp(other ? { title: '', message: other } : null);
      return;
    }
    setHelp(null);
    setBusy('submit');
    try {
      let step = form && !form.unsupported ? form : await startFlow('REGISTRATION');
      if (!step.actionId) {
        setOfferBrowser(true);
        show(BROWSER_STEP);
        return;
      }
      let result: FlowStep;
      try {
        result = await continueFlow(step.flowId, step.actionId, valuesFor(step));
      } catch (err) {
        // The first flow expired while they typed: start a fresh one once.
        if (!(err instanceof FlowError && err.code === 'FE-60001')) throw err;
        step = await startFlow('REGISTRATION');
        setForm(step);
        if (!step.actionId) throw err;
        result = await continueFlow(step.flowId, step.actionId, valuesFor(step));
      }
      await handle(result);
    } catch (err) {
      show(signUpHelp(err));
      // The flow id is spent after a failed step; start clean next time.
      startFlow('REGISTRATION').then(setForm).catch(() => setForm(null));
    } finally {
      setBusy(null);
    }
  };

  const submitNext = async () => {
    if (!next?.actionId) return;
    const missing = next.inputs.find((i) => i.required && !(nextValues[i.identifier] ?? '').trim());
    if (missing) return show({ title: '', message: `Enter ${missing.label.toLowerCase()}.` });
    setHelp(null);
    setBusy('submit');
    try {
      const values: Record<string, string> = {};
      for (const i of next.inputs) if (nextValues[i.identifier]) values[i.identifier] = nextValues[i.identifier].trim();
      await handle(await continueFlow(next.flowId, next.actionId, values));
    } catch (err) {
      show(signUpHelp(err));
    } finally {
      setBusy(null);
    }
  };

  const browser = async () => {
    setHelp(null);
    setBusy('browser');
    try {
      await signIn();
      leave();
    } catch (e) {
      if (!(e instanceof SignInCancelled)) {
        show({ title: 'Sign-up did not finish', message: e instanceof Error && e.message ? e.message : 'Please try again.', actions: ['browser'] });
      }
    } finally {
      setBusy(null);
    }
  };

  const toSignIn = () => {
    const params = { email: email.trim().toLowerCase(), ...(reason ? { reason } : {}) };
    if (fromSignIn) router.dismissTo({ pathname: '/sign-in', params });
    else router.replace({ pathname: '/sign-in', params });
  };

  const onAction = (a: AuthAction) => {
    if (a === 'signin') toSignIn();
    else if (a === 'reset') router.push({ pathname: '/forgot-password', params: { email: email.trim().toLowerCase() } });
    else if (a === 'browser' || a === 'google') browser();
    else if (a === 'retry') (next ? submitNext() : submit());
  };

  if (created) {
    return (
      <AuthScreen onBack={toSignIn} eyebrow="JOIN CARWITHDRIVER.LK" title="Account created">
        <Card className="items-center p-5">
          <View className="h-[68px] w-[68px] items-center justify-center rounded-[20px] bg-brand-tint">
            <MailCheck size={30} color={colors.brand} strokeWidth={1.7} />
          </View>
          <Text className="mt-4 font-xheavy text-[18px] text-ink">Confirm your email</Text>
          <Text className="mt-2 text-center font-med text-[13px] leading-5 text-muted">
            Your account is ready. We may have sent a confirmation link to{' '}
            <Text className="font-heavy text-ink">{email.trim().toLowerCase()}</Text>. Open it, then sign in with your new password.
          </Text>
          <View className="mt-4 self-stretch gap-1.5 rounded-xl bg-canvas px-3.5 py-3">
            <Text className="font-med text-[12.5px] leading-[18px] text-muted">• It can take a few minutes to arrive.</Text>
            <Text className="font-med text-[12.5px] leading-[18px] text-muted">• Can't find it? Check your spam or junk folder.</Text>
            <Text className="font-med text-[12.5px] leading-[18px] text-muted">• Wrong email? Go back and sign up again with the right one.</Text>
          </View>
          <Btn title="Sign in" big className="mt-5 self-stretch" onPress={toSignIn} />
        </Card>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      onBack={back}
      eyebrow="JOIN CARWITHDRIVER.LK"
      title={next ? 'One more step' : 'Create your account'}
      subtitle={next ? undefined : 'Free to join. Ask drivers for quotes and book with no booking fee.'}
      footer={<AuthTerms />}
    >
      {next ? (
        <Card>
          {next.texts.map((t, i) => (
            <Text key={i} className={`font-med text-[13.5px] leading-5 text-muted ${i ? 'mt-1.5' : ''}`}>
              {t}
            </Text>
          ))}
          {next.inputs.length ? (
            <View className={next.texts.length ? 'mt-4' : ''}>
              <FlowFields inputs={next.inputs} values={nextValues} onChange={(id, v) => setNextValues((p) => ({ ...p, [id]: v }))} />
            </View>
          ) : null}
          <AuthNotice help={help} onAction={onAction} busyAction={busy === 'browser' ? 'browser' : null} />
          <Btn title={next.actionLabel || 'Continue'} big className="mt-[18px]" loading={busy === 'submit'} onPress={submitNext} />
        </Card>
      ) : (
        <Card>
          {askName ? (
            <AuthField
              label="Full name"
              value={name}
              onChangeText={(v) => {
                setName(v);
                clearField('name');
              }}
              error={fieldErrors.name}
              placeholder="e.g. Emma Wilson"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              returnKeyType="next"
              onSubmitEditing={() => emailRef.current?.focus()}
            />
          ) : null}
          <AuthField
            className={askName ? 'mt-4' : ''}
            inputRef={emailRef}
            label="Email address"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              clearField('email');
            }}
            error={fieldErrors.email}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => (askMobile ? mobileRef : passwordRef).current?.focus()}
          />
          {askMobile ? (
            <AuthField
              className="mt-4"
              inputRef={mobileRef}
              label="Mobile number"
              value={mobile}
              onChangeText={(v) => {
                setMobile(v);
                clearField('mobile');
              }}
              error={fieldErrors.mobile}
              placeholder="+44 7700 900123"
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              hint="With your country code. Drivers see it only after you confirm a booking."
            />
          ) : null}
          <AuthField
            className="mt-4"
            inputRef={passwordRef}
            label="Create password"
            value={password}
            onChangeText={(v) => {
              setPassword(v);
              clearField('password');
            }}
            error={fieldErrors.password}
            placeholder="Minimum 8 characters"
            secure
            autoCapitalize="none"
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <PasswordChecklist password={password} showMissing={tried} />
          {unknownInputs.length ? (
            <View className="mt-4">
              <FlowFields inputs={unknownInputs} values={extra} onChange={(id, v) => setExtra((p) => ({ ...p, [id]: v }))} />
            </View>
          ) : null}
          <AuthNotice help={help} onAction={onAction} busyAction={busy === 'browser' ? 'browser' : null} />
          <Btn
            title="Create account"
            big
            className="mt-[18px]"
            loading={busy === 'submit'}
            disabled={busy === 'browser' || offerBrowser}
            onPress={submit}
          />
          {offerBrowser ? (
            help?.actions?.includes('browser') ? null : (
              <Btn title="Continue in browser" variant="secondary" big className="mt-2.5" loading={busy === 'browser'} onPress={browser} />
            )
          ) : (
            <>
              <AuthDivider />
              <Btn title="Sign up with Google" variant="secondary" big loading={busy === 'browser'} disabled={busy === 'submit'} onPress={browser} />
            </>
          )}
        </Card>
      )}

      {next ? null : <AuthSwitch
          text="Already have an account?"
          link="Sign in"
          onPress={() => (fromSignIn ? router.back() : router.replace({ pathname: '/sign-in', params: reason ? { reason } : {} }))}
        />}
    </AuthScreen>
  );
}
