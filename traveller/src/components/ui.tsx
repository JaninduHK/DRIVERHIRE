import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChevronLeft, Search, Star } from 'lucide-react-native';
import { colors, headerGradient } from '../theme/colors';

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export const cardShadow: ViewStyle = {
  shadowColor: '#0f1f2d',
  shadowOpacity: 0.06,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 6 },
  elevation: 2,
};

/** Green header that the body sheet overlaps. `back` adds the back button. */
export function Header({
  title,
  subtitle,
  back,
  right,
  children,
  pb = 42,
  titleSize = 21,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean | (() => void);
  right?: React.ReactNode;
  children?: React.ReactNode;
  pb?: number;
  titleSize?: number;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const onBack = typeof back === 'function' ? back : () => router.back();
  return (
    <LinearGradient
      colors={headerGradient as unknown as [string, string]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ paddingTop: insets.top + 8, paddingBottom: pb, paddingHorizontal: 16 }}
    >
      <StatusBar style="light" />
      {title || back || right ? (
        <View className="flex-row items-center gap-[11px]">
          {back ? <HeaderIcon onPress={onBack} label="Back" icon={<ChevronLeft size={20} color="#fff" strokeWidth={2.2} />} /> : null}
          <View className="min-w-0 flex-1">
            {title ? (
              <Text className="font-xheavy text-white" style={{ fontSize: titleSize, letterSpacing: -0.4 }} numberOfLines={2}>
                {title}
              </Text>
            ) : null}
            {subtitle ? <Text className="mt-0.5 font-med text-[13.5px] text-white/90">{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </LinearGradient>
  );
}

export function HeaderIcon({ onPress, icon, label }: { onPress?: () => void; icon: React.ReactNode; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      className="h-11 w-11 items-center justify-center rounded-xl active:opacity-80"
      style={{ backgroundColor: 'rgba(6,50,27,0.35)' }}
    >
      {icon}
    </Pressable>
  );
}

/** Translucent pill button for headers ("Edit", "Save", "Profile"). */
export function HeaderButton({ title, onPress, icon }: { title: string; onPress?: () => void; icon?: React.ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      className="h-11 flex-row items-center gap-1.5 rounded-xl px-3.5 active:opacity-80"
      style={{ backgroundColor: 'rgba(6,50,27,0.35)' }}
    >
      {icon}
      <Text className="font-heavy text-[13px] text-white">{title}</Text>
    </Pressable>
  );
}

/** The rounded canvas sheet under a Header. Scrolls unless `scroll={false}`. */
export function Body({
  children,
  onRefresh,
  refreshing = false,
  overlap = 26,
  bottomPad = 24,
  scroll = true,
  gap = 12,
}: {
  children: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  overlap?: number;
  bottomPad?: number;
  scroll?: boolean;
  gap?: number;
}) {
  const content = (
    <View style={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: bottomPad, gap }}>{children}</View>
  );
  return (
    <View className="flex-1 overflow-hidden rounded-t-[26px] bg-canvas" style={{ marginTop: -overlap }}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} colors={[colors.brand]} /> : undefined
          }
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </View>
  );
}

/** Sticky white bar at the bottom of a screen (CTA area). */
export function Foot({ children, row = false }: { children: React.ReactNode; row?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className={`border-t border-[#e3e9e7] bg-white px-4 pt-3 ${row ? 'flex-row items-center gap-2' : ''}`}
      style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
    >
      {children}
    </View>
  );
}

export function Card({
  children,
  className = '',
  pad = true,
  style,
  onPress,
}: {
  children: React.ReactNode;
  className?: string;
  pad?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
}) {
  const cls = `rounded-[18px] bg-white ${pad ? 'p-4' : ''} ${className}`;
  if (onPress) {
    return (
      <Pressable onPress={onPress} className={`${cls} active:opacity-90`} style={[cardShadow, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View className={cls} style={[cardShadow, style]}>
      {children}
    </View>
  );
}

/** Small uppercase label above a card ("REVIEWS", "EVERY TRIP INCLUDES"). */
export function SectionLabel({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View className="mx-0.5 mt-2 flex-row items-center justify-between">
      <Text className="font-xheavy text-[12px] uppercase tracking-[0.7px] text-muted-soft">{children}</Text>
      {right}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  return (
    <View className="mx-0.5 mt-2.5 flex-row items-center justify-between">
      <Text className="font-xheavy text-[16px] text-ink">{children}</Text>
      {right}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

type BtnVariant = 'primary' | 'secondary' | 'white' | 'outlineDark' | 'danger' | 'text' | 'textLight';

const btnBox: Record<BtnVariant, string> = {
  primary: 'bg-brand-btn active:bg-brand-press',
  secondary: 'border-[1.5px] border-line bg-white active:bg-chip',
  white: 'bg-white active:opacity-90',
  outlineDark: 'border-[1.5px] border-[#4b6072] active:opacity-80',
  danger: 'bg-crimson active:opacity-90',
  text: 'active:opacity-70',
  textLight: 'active:opacity-70',
};

const btnText: Record<BtnVariant, string> = {
  primary: 'text-white',
  secondary: 'text-ink',
  white: 'text-brand-press font-xheavy',
  outlineDark: 'text-white',
  danger: 'text-white',
  text: 'text-ink-soft',
  textLight: 'text-white',
};

export function Btn({
  title,
  onPress,
  variant = 'primary',
  big = false,
  loading = false,
  disabled = false,
  icon,
  className = '',
  flex = false,
}: {
  title: string;
  onPress?: () => void;
  variant?: BtnVariant;
  big?: boolean;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  className?: string;
  flex?: boolean;
}) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      className={`flex-row items-center justify-center gap-2 ${big ? 'min-h-[50px] rounded-[14px] px-5' : 'min-h-[44px] rounded-xl px-3.5'} ${btnBox[variant]} ${off ? 'opacity-60' : ''} ${flex ? 'flex-1' : ''} ${className}`}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' || variant === 'white' || variant === 'text' ? colors.btn : '#fff'} />
      ) : (
        <>
          {icon}
          <Text className={`${big ? 'text-[15.5px] font-xheavy' : 'text-[13.5px] font-heavy'} ${btnText[variant]}`} numberOfLines={1}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/** Filter / choice pill. Selected = dark ink, as in the design. */
export function ChipBtn({ label, on, onPress, small = false }: { label: string; on?: boolean; onPress?: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(on) }}
      className={`items-center justify-center rounded-full border-[1.5px] ${small ? 'h-9 px-3' : 'h-10 px-[15px]'} ${on ? 'border-ink bg-ink' : 'border-line bg-white active:bg-chip'}`}
    >
      <Text className={`font-heavy text-[13px] ${on ? 'text-white' : 'text-ink-soft'}`}>{label}</Text>
    </Pressable>
  );
}

export function ChipRow({ children, wrap = true }: { children: React.ReactNode; wrap?: boolean }) {
  if (!wrap) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {children}
      </ScrollView>
    );
  }
  return <View className="flex-row flex-wrap gap-2">{children}</View>;
}

export type TagTone = 'green' | 'neutral' | 'amber' | 'red';

const tagTone: Record<TagTone, { bg: string; fg: string }> = {
  green: { bg: '#dff3e7', fg: '#075f33' },
  neutral: { bg: '#e9eeec', fg: '#3d4b58' },
  amber: { bg: '#fdeecf', fg: '#7a4a06' },
  red: { bg: '#fde8ec', fg: '#97162f' },
};

export function Tag({ label, tone = 'neutral' }: { label: string; tone?: TagTone }) {
  const t = tagTone[tone];
  return (
    <View className="rounded-lg px-[9px] py-[5px]" style={{ backgroundColor: t.bg }}>
      <Text className="font-xheavy text-[12px]" style={{ color: t.fg }}>
        {label}
      </Text>
    </View>
  );
}

export function SearchField({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <View className="h-[46px] flex-row items-center gap-2 rounded-[13px] border-[1.5px] border-line bg-white px-3">
      <Search size={18} color={colors.muted} strokeWidth={1.9} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Search"
        className="h-full flex-1 font-med text-[14.5px] text-ink"
      />
    </View>
  );
}

export function Stepper({
  label,
  hint,
  value,
  min = 0,
  max = 30,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (n: number) => void;
}) {
  const btn = (text: string, next: number, disabled: boolean, a11y: string) => (
    <Pressable
      onPress={() => onChange(next)}
      disabled={disabled}
      accessibilityLabel={a11y}
      className={`h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-line bg-white active:bg-chip ${disabled ? 'opacity-40' : ''}`}
    >
      <Text className="font-med text-[20px] text-ink">{text}</Text>
    </Pressable>
  );
  return (
    <View className="flex-row items-center justify-between">
      <View>
        <Text className="font-xheavy text-[14.5px] text-ink">{label}</Text>
        {hint ? <Text className="font-med text-[12.5px] text-muted">{hint}</Text> : null}
      </View>
      <View className="flex-row items-center gap-1.5">
        {btn('−', value - 1, value <= min, `Fewer ${label.toLowerCase()}`)}
        <Text className="w-[26px] text-center font-xheavy text-[15px] text-ink">{value}</Text>
        {btn('+', value + 1, value >= max, `More ${label.toLowerCase()}`)}
      </View>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  autoCapitalize = 'sentences',
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words';
  maxLength?: number;
}) {
  return (
    <View>
      <Text className="mb-[5px] font-heavy text-[12.5px] text-ink-soft">{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        textAlignVertical={multiline ? 'top' : 'center'}
        className={`rounded-xl border-[1.5px] border-line bg-white px-[13px] font-semi text-[15px] text-ink ${multiline ? 'min-h-[92px] py-[11px]' : 'h-[46px]'}`}
      />
    </View>
  );
}

/** Two dashes-and-dots style divider line (RN has no reliable one-sided dashed border). */
export function Dashes({ color = '#93b8a4', vertical = false }: { color?: string; vertical?: boolean }) {
  if (vertical) {
    // The dashes sit in an absolutely placed strip, so they fill the space the
    // neighbours give them instead of making the row 280px tall.
    return (
      <View className="flex-1 overflow-hidden" style={{ width: 2 }}>
        <View style={{ position: 'absolute', top: 0, left: 0 }}>
          {Array.from({ length: 60 }).map((_, i) => (
            <View key={i} style={{ width: 2, height: 4, marginBottom: 3, backgroundColor: color }} />
          ))}
        </View>
      </View>
    );
  }
  return (
    <View className="flex-1 flex-row overflow-hidden" style={{ height: 2 }}>
      {Array.from({ length: 40 }).map((_, i) => (
        <View key={i} style={{ width: 4, height: 2, marginRight: 3, backgroundColor: color }} />
      ))}
    </View>
  );
}

/** Route line: dots joined by dashes, last stop a square. Up to 4 stops shown. */
export function Stops({ stops, dark = false }: { stops: string[]; dark?: boolean }) {
  const list = compactStops(stops);
  const ring = dark ? colors.bright : colors.deep;
  const fill = dark ? '#0f1f2d' : '#fff';
  const dash = dark ? '#6f8496' : '#93b8a4';
  return (
    <View className="flex-row">
      {list.map((name, i) => {
        const last = i === list.length - 1;
        return (
          <View key={`${name}-${i}`} className="min-w-0 flex-1 items-center px-[3px]">
            <View className="w-full flex-row items-center" style={{ height: 13 }}>
              {i === 0 ? <View className="flex-1" /> : <Dashes color={dash} />}
              <View
                style={{
                  width: 13,
                  height: 13,
                  borderRadius: last ? 4 : 7,
                  borderWidth: 3,
                  borderColor: ring,
                  backgroundColor: last ? ring : fill,
                  marginHorizontal: 3,
                }}
              />
              {last ? <View className="flex-1" /> : <Dashes color={dash} />}
            </View>
            <Text
              className={`mt-1.5 text-center font-heavy text-[12px] leading-[16px] ${dark ? 'text-white' : 'text-ink-mid'}`}
              numberOfLines={2}
            >
              {name}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const compactStops = (stops: string[]) => {
  const clean = stops.map((s) => s.trim()).filter(Boolean);
  if (clean.length <= 4) return clean;
  return [clean[0], clean[1], clean[clean.length - 2], clean[clean.length - 1]];
};

export function Rating({ score, count, size = 13 }: { score?: number | null; count?: number; size?: number }) {
  if (!score) return <Text className="font-heavy text-[12.5px] text-muted">New</Text>;
  return (
    <View className="flex-row items-center gap-[3px]">
      <Star size={size} color={colors.star} fill={colors.star} strokeWidth={0} />
      <Text className="font-heavy text-[12.5px] text-ink">{score.toFixed(1)}</Text>
      {count != null ? <Text className="font-med text-[12.5px] text-muted">({count})</Text> : null}
    </View>
  );
}

export function Price({ value, unit = '/day', big = false }: { value?: number | null; unit?: string; big?: boolean }) {
  if (!value) return null;
  return (
    <Text className="font-med text-[12.5px] text-muted">
      <Text className={`font-xheavy text-ink ${big ? 'text-[21px]' : 'text-[18px]'}`}>${Math.round(value)}</Text> {unit}
    </Text>
  );
}

/** Small grey fact pill under a driver name. */
export function Fact({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-row items-center gap-1 rounded-lg bg-chip px-2 py-[5px]">
      {typeof children === 'string' ? <Text className="font-semi text-[12px] text-ink-soft">{children}</Text> : children}
    </View>
  );
}

// ---------------------------------------------------------------------------
// States and sheets
// ---------------------------------------------------------------------------

export function Loading({ label }: { label?: string }) {
  return (
    <View className="items-center justify-center py-16">
      <ActivityIndicator color={colors.brand} />
      {label ? <Text className="mt-3 font-med text-[13px] text-muted">{label}</Text> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View className="items-center justify-center px-6 py-14">
      <Text className="text-center font-xheavy text-[15px] text-ink">Something went wrong</Text>
      <Text className="mt-2 text-center font-med text-[13px] text-muted">{message ?? 'Please try again.'}</Text>
      {onRetry ? <Btn title="Try again" variant="secondary" onPress={onRetry} className="mt-4" /> : null}
    </View>
  );
}

export function Empty({ title, text, action, onAction }: { title: string; text?: string; action?: string; onAction?: () => void }) {
  return (
    <View className="items-center px-[18px] py-[18px]">
      <Text className="text-center font-xheavy text-[15px] text-ink">{title}</Text>
      {text ? <Text className="mb-3 mt-1 text-center font-med text-[13px] leading-5 text-muted">{text}</Text> : null}
      {action ? <Btn title={action} onPress={onAction} /> : null}
    </View>
  );
}

export function Note({ children, left = false }: { children: React.ReactNode; left?: boolean }) {
  return (
    <Text className={`mt-2 font-med text-[12px] leading-[17px] text-muted ${left ? '' : 'text-center'}`}>{children}</Text>
  );
}

export function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <View className="rounded-xl bg-[#fde8ec] px-3.5 py-3" accessibilityRole="alert">
      <Text className="font-heavy text-[13.5px] text-[#97162f]">{message}</Text>
    </View>
  );
}

export function SuccessBox({ children }: { children: React.ReactNode }) {
  return (
    <View className="mt-3 rounded-xl bg-brand-tint px-[13px] py-[11px]">
      <Text className="font-heavy text-[13px] leading-[19px] text-brand-ink">{children}</Text>
    </View>
  );
}

/** Bottom sheet over a dim veil. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable className="flex-1 justify-end" style={{ backgroundColor: 'rgba(15,31,45,0.55)' }} onPress={onClose}>
        <Pressable onPress={() => {}} className="rounded-t-[26px] bg-white px-5 pt-6" style={{ paddingBottom: Math.max(insets.bottom, 14) + 8 }}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Key/value rows (trip details, payment). The `total` row is bold with a top rule. */
export function KeyValues({ rows }: { rows: { k: string; v: string; total?: boolean }[] }) {
  return (
    <View>
      {rows.map((row) => (
        <View
          key={row.k}
          className={`flex-row items-center justify-between gap-3.5 py-[7px] ${row.total ? 'mt-[7px] border-t border-[#e3e9e7] pt-[13px]' : ''}`}
        >
          <Text className={`text-[14px] ${row.total ? 'font-xheavy text-ink' : 'font-med text-muted'}`}>{row.k}</Text>
          <Text className={`flex-shrink text-right ${row.total ? 'font-xheavy text-[21px] text-ink' : 'font-heavy text-[14px] text-ink'}`}>{row.v}</Text>
        </View>
      ))}
    </View>
  );
}
