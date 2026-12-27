// Sign-in, sign-up and password-reset screens share the driver app's auth layout:
// a green header with eyebrow, title and subtitle, then a rounded canvas sheet that
// overlaps it and holds a white card of fields (mobile/src/app/(auth)/login.tsx).
import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, KeyboardAvoidingView, Platform, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, AlertTriangle, ArrowRight, Check, ChevronLeft, UserPlus, X } from 'lucide-react-native';
import { colors, headerGradient } from '../theme/colors';
import type { FlowInput } from '../api/flow';
import type { AuthAction, AuthHelp } from '../lib/authErrors';

export function AuthScreen({
  eyebrow,
  title,
  subtitle,
  onBack,
  close = false,
  right,
  headerExtra,
  footer,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  onBack: () => void;
  /** Show ✕ instead of ‹ (the sign-in screen opens as a modal). */
  close?: boolean;
  right?: React.ReactNode;
  headerExtra?: React.ReactNode;
  /** Pinned to the bottom of the page (pushed down when the content is short). */
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-canvas">
      <StatusBar style="light" />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <LinearGradient
          colors={headerGradient as unknown as [string, string]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingTop: insets.top + 8, paddingBottom: 56 }}
        >
          <View className="flex-row items-center justify-between px-5">
            <Pressable
              onPress={onBack}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={close ? 'Close' : 'Back'}
              className="h-10 w-10 items-center justify-center rounded-xl bg-white/20 active:bg-white/30"
            >
              {close ? <X size={18} color="#fff" strokeWidth={2.2} /> : <ChevronLeft size={18} color="#fff" strokeWidth={2.2} />}
            </Pressable>
            <View>{right}</View>
          </View>
          <View className="px-6 pt-3.5">
            {eyebrow ? <Text className="font-xheavy text-[12px] tracking-[1.2px] text-white/80">{eyebrow}</Text> : null}
            <Text className="mt-1 font-xheavy text-[25px] text-white" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? <Text className="mt-1.5 font-med text-[13.5px] leading-5 text-white/85">{subtitle}</Text> : null}
            {headerExtra}
          </View>
        </LinearGradient>

        <View className="flex-1 overflow-hidden rounded-t-[28px] bg-canvas" style={{ marginTop: -40 }}>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
            <View className="flex-1 px-[18px] pt-[18px]" style={{ paddingBottom: insets.bottom + (footer ? 14 : 28) }}>
              {children}
              {footer ? (
                <>
                  <View className="min-h-[24px] flex-1" />
                  {footer}
                </>
              ) : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

type FieldProps = Omit<React.ComponentProps<typeof TextInput>, 'value' | 'onChangeText' | 'secureTextEntry'> & {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  secure?: boolean;
  prefix?: string;
  labelRight?: React.ReactNode;
  hint?: string;
  /** Red border and this message under the box (replaces the hint). */
  error?: string | null;
  className?: string;
  inputRef?: React.Ref<TextInput>;
};

/** The driver app's TextField: label row, 48px box, Show/Hide pill for passwords, hint line. */
export function AuthField({ label, value, onChangeText, secure = false, prefix, labelRight, hint, error, className, inputRef, ...input }: FieldProps) {
  const [hidden, setHidden] = useState(secure);
  return (
    <View className={className}>
      {label || labelRight ? (
        <View className="mb-1.5 flex-row items-center justify-between">
          {label ? <Text className="font-heavy text-[12.5px] text-ink-soft">{label}</Text> : <View />}
          {labelRight}
        </View>
      ) : null}
      <View className={`h-12 flex-row items-center rounded-xl border-[1.5px] bg-white px-[13px] ${error ? 'border-danger' : 'border-line'}`}>
        {prefix ? <Text className="mr-2 font-heavy text-[14px] text-ink">{prefix}</Text> : null}
        <TextInput
          ref={inputRef}
          value={value}
          onChangeText={onChangeText}
          placeholderTextColor={colors.placeholder}
          secureTextEntry={hidden}
          autoCorrect={false}
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          className="h-full flex-1 font-semi text-[14px] text-ink"
          {...input}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            className="rounded-lg bg-[#eef7f2] px-[11px] py-[6px]"
          >
            <Text className="font-heavy text-[12.5px] text-brand-deep">{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <View className="mt-1.5 flex-row items-start gap-1.5" accessibilityRole="alert">
          <AlertCircle size={13} color={colors.danger} strokeWidth={2.4} style={{ marginTop: 2 }} />
          <Text className="flex-1 font-semi text-[12px] leading-[17px] text-danger">{error}</Text>
        </View>
      ) : hint ? (
        <Text className="mt-1.5 font-med text-[11.5px] leading-4 text-muted-soft">{hint}</Text>
      ) : null}
    </View>
  );
}

/** Red line under a card's fields, as in the driver app. */
export function AuthError({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <Text className="mt-3 font-med text-[12.5px] leading-[18px] text-danger" accessibilityRole="alert">
      {message}
    </Text>
  );
}

const ACTION_LABEL: Record<AuthAction, string> = {
  reset: 'Reset password',
  signin: 'Sign in instead',
  register: 'Create an account',
  google: 'Continue with Google',
  browser: 'Continue in browser',
  retry: 'Try again',
};

/**
 * What went wrong and what to do next, with buttons for the next step.
 * Pass only the actions the screen can handle in `onAction`.
 */
export function AuthNotice({
  help,
  onAction,
  busyAction,
}: {
  help: AuthHelp | null;
  onAction: (action: AuthAction) => void;
  busyAction?: AuthAction | null;
}) {
  if (!help || help.field) return null;
  const warn = help.tone === 'warning';
  const Icon = warn ? AlertTriangle : AlertCircle;
  const actions = help.actions ?? [];
  return (
    <View
      accessibilityRole="alert"
      className={`mt-3.5 rounded-[14px] border-[1.5px] px-3.5 py-3 ${warn ? 'border-[#f6d58b] bg-[#fff8e6]' : 'border-[#f5c2cc] bg-[#fdeef1]'}`}
    >
      <View className="flex-row items-start gap-2">
        <Icon size={17} color={warn ? '#b45309' : colors.danger} strokeWidth={2.3} style={{ marginTop: 1 }} />
        <View className="flex-1">
          {help.title ? <Text className={`font-xheavy text-[14px] ${warn ? 'text-[#7c3d0a]' : 'text-[#8f1530]'}`}>{help.title}</Text> : null}
          <Text className={`${help.title ? 'mt-0.5' : ''} font-med text-[13px] leading-[19px] ${warn ? 'text-[#8a4b12]' : 'text-[#97162f]'}`}>
            {help.message}
          </Text>
        </View>
      </View>
      {actions.length ? (
        <View className="mt-2.5 flex-row flex-wrap gap-2 pl-[25px]">
          {actions.map((a) => (
            <Pressable
              key={a}
              onPress={() => onAction(a)}
              disabled={Boolean(busyAction)}
              accessibilityRole="button"
              className={`rounded-[10px] border-[1.5px] bg-white px-3 py-[7px] active:opacity-80 ${busyAction ? 'opacity-60' : ''} ${warn ? 'border-[#f0c96f]' : 'border-[#efb3bf]'}`}
            >
              <Text className="font-heavy text-[12.5px] text-ink">{busyAction === a ? 'One moment…' : ACTION_LABEL[a]}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Live checklist of the sign-up password rules (Asgardeo: 8-64, upper, lower, number). */
export function PasswordChecklist({ password, showMissing }: { password: string; showMissing?: boolean }) {
  const rules = [
    { ok: password.length >= 8 && password.length <= 64, label: '8+ characters' },
    { ok: /[A-Z]/.test(password), label: 'A capital letter' },
    { ok: /[a-z]/.test(password), label: 'A lowercase letter' },
    { ok: /[0-9]/.test(password), label: 'A number' },
  ];
  return (
    <View className="mt-2 flex-row flex-wrap gap-x-3.5 gap-y-1.5" accessibilityLabel="Password rules">
      {rules.map((r) => {
        const bad = showMissing && !r.ok;
        return (
          <View key={r.label} className="flex-row items-center gap-1.5">
            <View
              className={`h-4 w-4 items-center justify-center rounded-full ${r.ok ? 'bg-brand' : bad ? 'border-[1.5px] border-danger' : 'border-[1.5px] border-line'}`}
            >
              {r.ok ? <Check size={10} color="#fff" strokeWidth={3.2} /> : null}
            </View>
            <Text className={`font-semi text-[12px] ${r.ok ? 'text-brand-deep' : bad ? 'text-danger' : 'text-muted-soft'}`}>{r.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** "Text  Link" row under the card ("New here? Create an account"). */
export function AuthSwitch({ text, link, onPress }: { text: string; link: string; onPress: () => void }) {
  return (
    <Pressable className="mt-6 flex-row justify-center" onPress={onPress} hitSlop={8} accessibilityRole="link">
      <Text className="font-med text-[13.5px] text-muted">{text} </Text>
      <Text className="font-heavy text-[13.5px] text-brand-deep">{link}</Text>
    </Pressable>
  );
}

/** Tappable card that sends new travellers to sign-up (styled like Home's "Get quotes" card). */
export function CreateAccountCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Create a free account"
      className="mt-3.5 flex-row items-center gap-3 rounded-[18px] border-[1.5px] border-brand-tint bg-brand-soft py-3.5 pl-3.5 pr-4 active:opacity-90"
    >
      <View className="h-11 w-11 items-center justify-center rounded-xl bg-white">
        <UserPlus size={21} color={colors.deep} strokeWidth={2} />
      </View>
      <View className="flex-1">
        <Text className="font-med text-[12.5px] text-muted">New to carwithdriver.lk?</Text>
        <Text className="mt-0.5 font-xheavy text-[15.5px] text-ink">Create a free account</Text>
        <Text className="mt-0.5 font-med text-[12px] leading-[17px] text-muted">Takes a minute. Get quotes and chat with drivers.</Text>
      </View>
      <View className="h-9 w-9 items-center justify-center rounded-full bg-brand-btn">
        <ArrowRight size={18} color="#fff" strokeWidth={2.4} />
      </View>
    </Pressable>
  );
}

export function AuthDivider({ label = 'or' }: { label?: string }) {
  return (
    <View className="my-4 flex-row items-center gap-3">
      <View className="h-px flex-1 bg-hairline" />
      <Text className="font-med text-[12.5px] text-muted-soft">{label}</Text>
      <View className="h-px flex-1 bg-hairline" />
    </View>
  );
}

export function AuthTerms() {
  return (
    <Text className="px-4 text-center font-med text-[12px] leading-[18px] text-muted-soft">
      By continuing you agree to our{' '}
      <Text className="font-heavy text-brand-deep" onPress={() => Linking.openURL('https://carwithdriver.lk/terms')}>
        Terms
      </Text>{' '}
      and{' '}
      <Text className="font-heavy text-brand-deep" onPress={() => Linking.openURL('https://carwithdriver.lk/privacy-policy')}>
        Privacy Policy
      </Text>
      .
    </Text>
  );
}

const KEYBOARD: Record<string, React.ComponentProps<typeof TextInput>['keyboardType']> = {
  EMAIL: 'email-address',
  TELEPHONE: 'phone-pad',
  NUMBER: 'number-pad',
  OTP: 'number-pad',
};

/** Fields of a flow step the app has no fixed form for (e.g. an email code). */
export function FlowFields({
  inputs,
  values,
  onChange,
}: {
  inputs: FlowInput[];
  values: Record<string, string>;
  onChange: (identifier: string, value: string) => void;
}) {
  return (
    <View className="gap-4">
      {inputs.map((f) => (
        <AuthField
          key={f.identifier}
          label={f.label}
          value={values[f.identifier] ?? ''}
          onChangeText={(v) => onChange(f.identifier, v)}
          placeholder={f.placeholder}
          hint={f.hint}
          secure={f.variant === 'PASSWORD'}
          keyboardType={KEYBOARD[f.variant] ?? 'default'}
          autoCapitalize={f.variant === 'TEXT' ? 'sentences' : 'none'}
        />
      ))}
    </View>
  );
}
