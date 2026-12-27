import { useState } from 'react';
import { View, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { CLAIM, continueFlow, startFlow, type FlowStep } from '../api/flow';
import { BROWSER_STEP, checkEmail, resetHelp, type AuthAction, type AuthHelp } from '../lib/authErrors';
import { Btn, Card } from '../components/ui';
import { AuthField, AuthNotice, AuthScreen, FlowFields } from '../components/AuthKit';
import { colors } from '../theme/colors';

// Asgardeo's own reset page, for flows the app cannot finish.
const RECOVERY_URL = 'https://accounts.asgardeo.io/t/carwithdriversso/accountrecoveryendpoint/recoveraccountrouter.do';
const EMAIL_IDS = new Set<string>([CLAIM.username, CLAIM.email]);

export default function ForgotPassword() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState<AuthHelp | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [resent, setResent] = useState(false);
  // A later step of the flow (for example a code instead of a link).
  const [next, setNext] = useState<FlowStep | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});

  const address = email.trim().toLowerCase();

  // After the email is accepted, anything without fields to fill (a "check your email"
  // message, a redirect to Asgardeo's notice page, or COMPLETE) means the link is on its way.
  const handle = (step: FlowStep) => {
    if (step.complete || step.info || step.type === 'REDIRECTION' || step.inputs.length === 0) return setSent(true);
    if (step.unsupported) return setHelp(BROWSER_STEP);
    setNext(step);
    setValues({});
  };

  const submit = async (again = false) => {
    const problem = checkEmail(address);
    if (problem) {
      setEmailError(problem.message);
      return;
    }
    setEmailError(null);
    setHelp(null);
    setBusy(true);
    try {
      const step = await startFlow('PASSWORD_RECOVERY');
      const inputs: Record<string, string> = {};
      for (const i of step.inputs) if (EMAIL_IDS.has(i.identifier)) inputs[i.identifier] = address;
      if (!step.actionId || !Object.keys(inputs).length) {
        setHelp(BROWSER_STEP);
        return;
      }
      handle(await continueFlow(step.flowId, step.actionId, inputs));
      if (again) setResent(true);
    } catch (err) {
      setHelp(resetHelp(err));
    } finally {
      setBusy(false);
    }
  };

  const submitNext = async () => {
    if (!next?.actionId) return;
    const missing = next.inputs.find((i) => i.required && !(values[i.identifier] ?? '').trim());
    if (missing) return setHelp({ title: '', message: `Enter ${missing.label.toLowerCase()}.` });
    setHelp(null);
    setBusy(true);
    try {
      const inputs: Record<string, string> = {};
      for (const i of next.inputs) if (values[i.identifier]) inputs[i.identifier] = values[i.identifier].trim();
      handle(await continueFlow(next.flowId, next.actionId, inputs));
    } catch (err) {
      setHelp(resetHelp(err));
    } finally {
      setBusy(false);
    }
  };

  const onAction = (a: AuthAction) => {
    if (a === 'browser') WebBrowser.openBrowserAsync(RECOVERY_URL);
    else if (a === 'retry') (next ? submitNext() : submit());
  };

  return (
    <AuthScreen onBack={() => router.back()} eyebrow="ACCOUNT HELP" title="Reset your password">
      {sent ? (
        <Card className="items-center p-5">
          <View className="h-[68px] w-[68px] items-center justify-center rounded-[20px] bg-brand-tint">
            <MailCheck size={30} color={colors.brand} strokeWidth={1.7} />
          </View>
          <Text className="mt-4 font-xheavy text-[18px] text-ink">Check your email</Text>
          <Text className="mt-2 text-center font-med text-[13px] leading-5 text-muted">
            If <Text className="font-heavy text-ink">{address}</Text> has a traveller account, we sent it a link to choose a new password.
          </Text>
          <View className="mt-4 self-stretch gap-1.5 rounded-xl bg-canvas px-3.5 py-3">
            <Text className="font-med text-[12.5px] leading-[18px] text-muted">• It can take a few minutes. Check spam or junk too.</Text>
            <Text className="font-med text-[12.5px] leading-[18px] text-muted">• Use the email you signed up with.</Text>
            <Text className="font-med text-[12.5px] leading-[18px] text-muted">
              • Signed up with Google? There is no password to reset: use Continue with Google on the sign-in screen.
            </Text>
          </View>
          {resent ? (
            <Text className="mt-3 font-heavy text-[12.5px] text-brand-deep" accessibilityRole="alert">
              We sent another link.
            </Text>
          ) : null}
          <AuthNotice help={help} onAction={onAction} />
          <Btn title="Back to sign in" big className="mt-5 self-stretch" onPress={() => router.back()} />
          <Btn title="Send again" variant="secondary" big className="mt-2.5 self-stretch" loading={busy} onPress={() => submit(true)} />
        </Card>
      ) : next ? (
        <Card>
          {next.texts.map((t, i) => (
            <Text key={i} className={`font-med text-[13.5px] leading-5 text-muted ${i ? 'mt-1.5' : ''}`}>
              {t}
            </Text>
          ))}
          <View className={next.texts.length ? 'mt-4' : ''}>
            <FlowFields inputs={next.inputs} values={values} onChange={(id, v) => setValues((p) => ({ ...p, [id]: v }))} />
          </View>
          <AuthNotice help={help} onAction={onAction} />
          <Btn title={next.actionLabel || 'Continue'} big className="mt-4" loading={busy} onPress={submitNext} />
        </Card>
      ) : (
        <Card>
          <Text className="mb-3.5 font-med text-[13.5px] leading-5 text-muted">
            Enter the email you signed up with and we will send you a link to choose a new password.
          </Text>
          <AuthField
            label="Email address"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              if (emailError) setEmailError(null);
            }}
            error={emailError}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={() => submit()}
          />
          <AuthNotice help={help} onAction={onAction} />
          <Btn title="Send reset link" big className="mt-4" loading={busy} onPress={() => submit()} />
        </Card>
      )}
    </AuthScreen>
  );
}
