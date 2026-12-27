import { View, Text, Pressable, ScrollView, TextInput, Modal, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react-native';
import { colors } from '../theme/colors';

// Shared pieces of the driver and vehicle directories: search + filter button,
// the sideways quick-filter chips and the slide-up filter sheet.

export function FilterSearchBar({
  value,
  onChangeText,
  placeholder,
  activeCount,
  onOpenFilters,
  label = 'Search',
}: {
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  activeCount: number;
  onOpenFilters: () => void;
  label?: string;
}) {
  return (
    <View className="flex-row gap-2 px-4 pt-[18px]">
      <View className="h-[46px] flex-1 flex-row items-center gap-2 rounded-[14px] border-[1.5px] border-[#e2e8ea] bg-white px-3.5">
        <Search size={17} color={colors.mutedSoft} strokeWidth={2} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#8a96a0"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={label}
          className="h-full flex-1 font-med text-[14px] text-ink"
        />
        {value ? (
          <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityLabel="Clear search">
            <X size={16} color={colors.mutedSoft} strokeWidth={2.2} />
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={onOpenFilters}
        accessibilityRole="button"
        accessibilityLabel={activeCount ? `Filters, ${activeCount} on` : 'Filters'}
        className="h-[46px] w-[46px] items-center justify-center rounded-[14px] bg-ink active:opacity-85"
      >
        <SlidersHorizontal size={18} color="#fff" strokeWidth={1.9} />
        {activeCount ? (
          <View className="absolute -right-1.5 -top-1.5 h-[20px] min-w-[20px] items-center justify-center rounded-full border-2 border-white bg-brand px-1">
            <Text className="font-xheavy text-[10.5px] text-white">{activeCount}</Text>
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/** Quick filters that slide sideways, padded so the first and last chip sit fully on screen. */
export function ChipScroller({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, alignItems: 'center' }}
    >
      {children}
    </ScrollView>
  );
}

export function QuickChip({
  on,
  onPress,
  label,
  icon,
  trailing,
}: {
  on: boolean;
  onPress: () => void;
  label: string;
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      className={`h-[38px] flex-row items-center gap-1.5 rounded-full px-[13px] ${on ? 'bg-brand-btn' : 'border-[1.5px] border-[#e2e8ea] bg-white active:bg-chip'}`}
    >
      {icon}
      <Text className={`text-[13px] ${on ? 'font-heavy text-white' : 'font-semi text-ink-soft'}`}>{label}</Text>
      {trailing ?? (on ? <X size={12} color="#fff" strokeWidth={2.6} /> : null)}
    </Pressable>
  );
}

/** An off chip with a ▾ that opens the filter sheet. */
export function MenuChip({ label, onPress }: { label: string; onPress: () => void }) {
  return <QuickChip on={false} onPress={onPress} label={label} trailing={<ChevronDown size={14} color={colors.mutedSoft} strokeWidth={2.4} />} />;
}

export function SheetLabel({ children }: { children: string }) {
  return <Text className="mb-2.5 font-xheavy text-[12px] uppercase tracking-[0.6px] text-muted-soft">{children}</Text>;
}

export function Pill({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      className={`rounded-full border-[1.5px] px-[15px] py-2.5 ${on ? 'border-brand bg-brand-tint' : 'border-transparent bg-[#f2f4f3]'}`}
    >
      <Text className={`font-heavy text-[13px] ${on ? 'text-brand-ink' : 'text-muted'}`}>{label}</Text>
    </Pressable>
  );
}

export function Segment({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      className={`flex-1 items-center rounded-xl py-2.5 ${on ? 'bg-brand-btn' : 'bg-[#f2f4f3]'}`}
    >
      <Text className={`font-heavy text-[13px] ${on ? 'text-white' : 'text-muted'}`}>{label}</Text>
    </Pressable>
  );
}

export function SortList<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View>
      {options.map((s, i) => {
        const on = value === s.value;
        return (
          <Pressable
            key={s.value}
            onPress={() => onChange(s.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            className="flex-row items-center justify-between py-[13px]"
            style={i < options.length - 1 ? { borderBottomWidth: 1, borderBottomColor: colors.hairline } : undefined}
          >
            <Text className={`text-[14px] ${on ? 'font-heavy text-ink' : 'font-semi text-ink-soft'}`}>{s.label}</Text>
            {on ? (
              <View className="h-[22px] w-[22px] items-center justify-center rounded-full bg-brand-btn">
                <Check size={13} color="#fff" strokeWidth={3} />
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Slide-up filter sheet: title + "Clear all", a scrolling body and Reset / Show N. */
export function FilterSheetShell({
  visible,
  onClose,
  onReset,
  showLabel,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  onReset: () => void;
  showLabel: string;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable className="absolute inset-0" style={{ backgroundColor: 'rgba(15,31,45,0.5)' }} onPress={onClose} accessibilityLabel="Close filters" />
        <View className="rounded-t-[26px] bg-white" style={{ maxHeight: height * 0.88 }}>
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-11 rounded-full bg-[#e2e8ea]" />
          </View>
          <View className="flex-row items-center justify-between px-[18px] py-3">
            <Text className="font-xheavy text-[18px] text-ink">Filters</Text>
            <Pressable onPress={onReset} hitSlop={8}>
              <Text className="font-heavy text-[13px] text-brand-dark">Clear all</Text>
            </Pressable>
          </View>
          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 14, gap: 22 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          <View className="flex-row gap-2.5 border-t border-hairline px-[18px] pt-3.5" style={{ paddingBottom: Math.max(insets.bottom, 14) + 8 }}>
            <Pressable onPress={onReset} className="items-center justify-center rounded-[14px] border-[1.5px] border-[#e2e8ea] px-5 py-[14px] active:bg-chip">
              <Text className="font-heavy text-[14px] text-ink">Reset</Text>
            </Pressable>
            <Pressable onPress={onClose} className="flex-1 items-center justify-center rounded-[14px] bg-brand-btn py-[14px] active:bg-brand-press">
              <Text className="font-xheavy text-[15px] text-white">{showLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
