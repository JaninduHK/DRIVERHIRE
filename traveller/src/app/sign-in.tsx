import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../auth/AuthContext';
import { ApiError } from '../api/client';
import { SignInCancelled } from '../lib/sso';
import { checkEmail, signInHelp, type AuthAction, type AuthFieldName, type AuthHelp } from '../lib/authErrors';
import { Btn, Card } from '../components/ui';
import { AuthDivider, AuthField, AuthNotice, AuthScreen, AuthTerms, CreateAccountCard } from '../components/AuthKit';

export default function SignIn() {
  const { signIn, signInWithPassword } = useAuth();
  const router = useRouter();
  const { reason, email: emailParam } = useLocalSearchParams<{ reason?: string; email?: string }>();
  const passwordRef = useRef<TextInput>(null);
  const [email, setEmail] = useState(emailParam ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'password' | 'browser' | null>(null);
  const [help, setHelp] = useState<AuthHelp | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<AuthFieldName, string>>>({});

  // Back from sign-up with the new account's email.
  useEffect(() => {
    if (emailParam) setEmail(emailParam);
  }, [emailParam]);

  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const show = (h: AuthHelp | null) => {
    if (h?.field) {
      setFieldErrors({ [h.field]: h.message });
      setHelp(null);
    } else {
      setFieldErrors({});
      setHelp(h);
    }
  };

  const submit = async () => {
    const e = email.trim().toLowerCase();
    const errors: Partial<Record<AuthFieldName, string>> = {};
    const emailProblem = checkEmail(e);
    if (emailProblem) errors.email = emailProblem.message;
    if (!password) errors.password = 'Enter your password.';
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      setHelp(null);
      return;
    }
    show(null);
    setBusy('password');
    try {
      await signInWithPassword(e, password);
      done();
    } catch (err) {
      show(signInHelp(err, e));
      if (err instanceof ApiError && err.code === 'invalid_credentials') setPassword('');
    } finally {
      setBusy(null);
    }
  };

  // Google accounts and extra sign-in steps use the secure sign-in page.
  const browser = async () => {
    show(null);
    setBusy('browser');
    try {
      await signIn();
      done();
    } catch (e) {
      if (!(e instanceof SignInCancelled)) {
        show({
          title: 'Sign-in did not finish',
          message: e instanceof Error && e.message ? e.message : 'Please try again.',
          actions: ['browser'],
        });
      }
    } finally {
      setBusy(null);
    }
  };

  const onAction = (a: AuthAction) => {
    if (a === 'reset') router.push({ pathname: '/forgot-password', params: { email: email.trim() } });
    else if (a === 'register') router.push({ pathname: '/register', params: { via: 'sign-in', ...(reason ? { reason } : {}) } });
    else if (a === 'google' || a === 'browser') browser();
    else if (a === 'retry') submit();
  };
  const offerBrowser = Boolean(help?.actions?.includes('browser'));

  return (
    <AuthScreen
      close
      onBack={() => router.back()}
      eyebrow="TRAVELLER ACCOUNT"
      title="Welcome back"
      subtitle={reason || 'Sign in to get quotes, chat with drivers and keep your bookings in one place.'}
      footer={<AuthTerms />}
    >
      <Card>
        <AuthField
          label="Email address"
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
          }}
          error={fieldErrors.email}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
        />
        <AuthField
          className="mt-4"
          inputRef={passwordRef}
          label="Password"
          value={password}
          onChangeText={(v) => {
            setPassword(v);
            if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
          }}
          error={fieldErrors.password}
          placeholder="Your password"
          secure
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          labelRight={
            <Pressable
              onPress={() => router.push({ pathname: '/forgot-password', params: { email: email.trim() } })}
              hitSlop={8}
              accessibilityRole="link"
            >
              <Text className="font-heavy text-[12.5px] text-brand-deep">Forgot?</Text>
            </Pressable>
          }
        />
        <AuthNotice help={help} onAction={onAction} busyAction={busy === 'browser' ? 'browser' : null} />
        <Btn title="Sign in" big className="mt-[18px]" loading={busy === 'password'} disabled={busy === 'browser'} onPress={submit} />
        {offerBrowser ? null : (
          <>
            <AuthDivider />
            <Btn
              title="Continue with Google"
              variant="secondary"
              big
              loading={busy === 'browser'}
              disabled={busy === 'password'}
              onPress={browser}
            />
          </>
        )}
      </Card>

      <CreateAccountCard onPress={() => router.push({ pathname: '/register', params: { via: 'sign-in', ...(reason ? { reason } : {}) } })} />
    </AuthScreen>
  );
}
