import { useMemo, useState } from 'react';
import { View, Text, FlatList, RefreshControl, Pressable, ScrollView, Modal, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BadgeCheck, Check, ChevronDown, ChevronLeft, MapPin } from 'lucide-react-native';
import { Header, Loading, ErrorState, Empty } from '../../components/ui';
import { ChipScroller, FilterSearchBar, MenuChip, Pill, QuickChip, Segment, SheetLabel as SectionLabel } from '../../components/Filters';
import { DriverListCard } from '../../components/cards';
import { useDrivers } from '../../hooks/queries';
import { useSaved } from '../../lib/saved';
import { useAskForQuote } from '../../hooks/useAskForQuote';
import { driverBase, driverRate } from '../../lib/catalog';
import { LOCATIONS, driverTownSlug, serviceAreaTowns, SERVICE_AREAS } from '../../constants/locations';
import { colors } from '../../theme/colors';
import type { Driver } from '../../types';

// Same filters as the website's driver directory (frontend/src/pages/DriversDirectory.jsx).
// Perks are the badges GET /drivers puts on each driver (from their vehicles).
const ENGLISH = 'English speaking';
const PERKS: { badge: string; label: string }[] = [
  { badge: ENGLISH, label: 'English speaking' },
  { badge: 'Airport meet & greet', label: 'Airport meet & greet' },
  { badge: 'Fuel & insurance included', label: 'Fuel included' },
  { badge: 'Meals & accommodation covered', label: 'Meals covered' },
  { badge: 'Parking & tolls covered', label: 'Parking & tolls' },
  { badge: 'All taxes included', label: 'All taxes' },
];
// Values match User.licenseType; the API only shows it once an admin approved the licence.
const LICENSES = [
  { value: 'Tourist Driver', label: 'SLTDA tourist driver' },
  { value: 'Chauffeur Guide Lecturer', label: 'Chauffeur guide' },
];
const PRICES = [
  { label: 'Any', min: '', max: '' },
  { label: 'Under $50', min: '', max: '50' },
  { label: '$50 – $80', min: '50', max: '80' },
  { label: '$80+', min: '80', max: '' },
];
const RATINGS = [
  { value: '', label: 'Any' },
  { value: '4', label: '4.0★ +' },
  { value: '4.5', label: '4.5★ +' },
];
const EXPERIENCE = [
  { value: '', label: 'Any' },
  { value: '5', label: '5+ years' },
  { value: '10', label: '10+ years' },
];
const SORTS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'experience', label: 'Most experienced' },
];

type Filters = {
  search: string;
  town: string;
  perks: string[];
  licenses: string[];
  minPrice: string;
  maxPrice: string;
  minRating: string;
  minExperience: string;
  sort: string;
};

const EMPTY: Filters = {
  search: '',
  town: '',
  perks: [],
  licenses: [],
  minPrice: '',
  maxPrice: '',
  minRating: '',
  minExperience: '',
  sort: 'recommended',
};

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

const hasPerk = (d: Driver, badge: string) => (badge === ENGLISH && Boolean(d.hasEnglishDriver)) || (d.badges ?? []).includes(badge);

const townsFor = (d: Driver) => {
  const towns = new Set<string>(serviceAreaTowns(d.serviceAreas));
  const base = driverTownSlug(d);
  if (base) towns.add(base);
  return towns;
};

const perkLabel = (badge: string) => PERKS.find((p) => p.badge === badge)?.label ?? badge;

export default function AllDrivers() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, isLoading, isError, refetch, isRefetching } = useDrivers();
  const { isSavedDriver, toggleDriver } = useSaved();
  const askForQuote = useAskForQuote();
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sheet, setSheet] = useState<null | 'all' | 'town'>(null);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  const drivers = useMemo(() => (data ?? []).filter((d) => !d.notTakingBookings), [data]);

  // Only towns that have drivers (based there or covering it), with how many.
  const towns = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of drivers) for (const t of townsFor(d)) counts.set(t, (counts.get(t) ?? 0) + 1);
    return LOCATIONS.filter((l) => counts.has(l.slug) || l.slug === filters.town).map((l) => ({
      slug: l.slug,
      name: l.name,
      count: counts.get(l.slug) ?? 0,
    }));
  }, [drivers, filters.town]);

  const list = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    const min = Number(filters.minPrice);
    const max = Number(filters.maxPrice);
    const result = drivers.filter((d) => {
      if (filters.town && !townsFor(d).has(filters.town)) return false;
      if (term) {
        const areaNames = (d.serviceAreas ?? []).map((s) => SERVICE_AREAS.find((a) => a.slug === s)?.name);
        const hay = [d.name, d.description, driverBase(d), d.address, d.featuredVehicle?.model, ...(d.badges ?? []), ...areaNames]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      if (filters.perks.length && !filters.perks.every((p) => hasPerk(d, p))) return false;
      if (filters.licenses.length && !filters.licenses.includes(d.licenseType ?? '')) return false;
      const rate = driverRate(d) ?? 0;
      if (filters.minPrice && rate < min) return false;
      if (filters.maxPrice && rate > max) return false;
      if (filters.minRating && (d.reviewScore ?? 0) < Number(filters.minRating)) return false;
      if (filters.minExperience && (d.experienceYears ?? 0) < Number(filters.minExperience)) return false;
      return true;
    });
    // "Recommended" keeps the server's ranking.
    if (filters.sort === 'rating') result.sort((a, b) => (b.reviewScore ?? 0) - (a.reviewScore ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0));
    if (filters.sort === 'experience') result.sort((a, b) => (b.experienceYears ?? 0) - (a.experienceYears ?? 0));
    if (!filters.town) return result;
    const based = (d: Driver) => driverTownSlug(d) === filters.town;
    return [...result.filter(based), ...result.filter((d) => !based(d))];
  }, [drivers, filters]);

  const englishOn = filters.perks.includes(ENGLISH);
  const otherPerks = filters.perks.filter((p) => p !== ENGLISH);
  const priceOn = Boolean(filters.minPrice || filters.maxPrice);
  const activeCount =
    (filters.town ? 1 : 0) +
    filters.perks.length +
    filters.licenses.length +
    (priceOn ? 1 : 0) +
    (filters.minRating ? 1 : 0) +
    (filters.minExperience ? 1 : 0);
  const anyFilter = activeCount > 0 || Boolean(filters.search) || filters.sort !== 'recommended';
  const townName = towns.find((t) => t.slug === filters.town)?.name;

  return (
    <View className="flex-1 bg-canvas">
      <Header title="All drivers" back />
      <View className="flex-1 overflow-hidden rounded-t-[26px] bg-canvas" style={{ marginTop: -26 }}>
        <View className="border-b border-hairline bg-canvas">
          <FilterSearchBar
            value={filters.search}
            onChangeText={(search) => set({ search })}
            placeholder="Name, perk or destination"
            activeCount={activeCount}
            onOpenFilters={() => setSheet('all')}
            label="Search drivers"
          />

          {/* Quick filters: slides sideways, padded so the first and last chip sit fully on screen. */}
          <ChipScroller>
            <QuickChip
              on={Boolean(filters.town)}
              onPress={() => setSheet('town')}
              icon={<MapPin size={14} color={filters.town ? '#fff' : colors.brand} strokeWidth={2.2} />}
              label={townName ?? 'Any location'}
              trailing={<ChevronDown size={14} color={filters.town ? '#fff' : colors.mutedSoft} strokeWidth={2.4} />}
            />
            <QuickChip on={englishOn} onPress={() => set({ perks: toggle(filters.perks, ENGLISH) })} label="English speaking" />
            {LICENSES.map((l) => {
              const on = filters.licenses.includes(l.value);
              return <QuickChip key={l.value} on={on} onPress={() => set({ licenses: toggle(filters.licenses, l.value) })} label={l.label} />;
            })}
            {otherPerks.length ? (
              <QuickChip
                on
                onPress={() => set({ perks: englishOn ? [ENGLISH] : [] })}
                label={otherPerks.length === 1 ? perkLabel(otherPerks[0]) : `${otherPerks.length} perks`}
              />
            ) : (
              <MenuChip label="Perks" onPress={() => setSheet('all')} />
            )}
            {priceOn ? (
              <QuickChip
                on
                onPress={() => set({ minPrice: '', maxPrice: '' })}
                label={`$${filters.minPrice || '0'}${filters.maxPrice ? `–$${filters.maxPrice}` : '+'}`}
              />
            ) : (
              <MenuChip label="Price" onPress={() => setSheet('all')} />
            )}
            {filters.minRating ? (
              <QuickChip on onPress={() => set({ minRating: '' })} label={`${filters.minRating}★ +`} />
            ) : (
              <MenuChip label="Reviews" onPress={() => setSheet('all')} />
            )}
          </ChipScroller>
        </View>

        {isLoading ? (
          <Loading />
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : (
          <FlatList
            data={list}
            keyExtractor={(d) => d.id}
            contentContainerStyle={{
              padding: 16,
              paddingTop: 14,
              gap: 12,
              paddingBottom: 32 + insets.bottom,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.brand} colors={[colors.brand]} />}
            ListHeaderComponent={
              <View className="flex-row items-center justify-between">
                <Text className="font-xheavy text-[12px] uppercase tracking-[0.6px] text-muted-soft">
                  {list.length} driver{list.length === 1 ? '' : 's'}
                </Text>
                {anyFilter ? (
                  <Pressable onPress={() => setFilters(EMPTY)} hitSlop={8}>
                    <Text className="font-heavy text-[12.5px] text-brand-dark">Clear filters</Text>
                  </Pressable>
                ) : null}
              </View>
            }
            ListEmptyComponent={<Empty title="No drivers match" text="Try another search, or clear some filters." />}
            renderItem={({ item }) => (
              <DriverListCard
                driver={item}
                saved={isSavedDriver(item.id)}
                onToggleSave={() => toggleDriver(item.id)}
                onOpen={() => router.push(`/drivers/${item.id}`)}
                onQuote={() => askForQuote({ id: item.id, name: item.name })}
              />
            )}
          />
        )}
      </View>

      <FilterSheet
        mode={sheet}
        onMode={setSheet}
        filters={filters}
        set={set}
        towns={towns}
        count={list.length}
        onReset={() => setFilters((f) => ({ ...EMPTY, search: f.search }))}
      />
    </View>
  );
}

function FilterSheet({
  mode,
  onMode,
  filters,
  set,
  towns,
  count,
  onReset,
}: {
  mode: null | 'all' | 'town';
  onMode: (m: null | 'all' | 'town') => void;
  filters: Filters;
  set: (p: Partial<Filters>) => void;
  towns: { slug: string; name: string; count: number }[];
  count: number;
  onReset: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Whether the town list was opened from the full sheet (back goes there) or the quick chip.
  const [fromAll, setFromAll] = useState(false);
  const close = () => {
    setFromAll(false);
    onMode(null);
  };
  const pickTown = (town: string) => {
    set({ town });
    if (fromAll) {
      setFromAll(false);
      onMode('all');
    } else close();
  };
  const townName = towns.find((t) => t.slug === filters.town)?.name;

  return (
    <Modal visible={mode !== null} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <View className="flex-1 justify-end">
        <Pressable
          className="absolute inset-0"
          style={{ backgroundColor: 'rgba(15,31,45,0.5)' }}
          onPress={close}
          accessibilityLabel="Close filters"
        />
        <View className="rounded-t-[26px] bg-white" style={{ maxHeight: height * 0.88 }}>
          <View className="items-center pt-2.5">
            <View className="h-1.5 w-11 rounded-full bg-[#e2e8ea]" />
          </View>

          {mode === 'town' ? (
            <>
              <View className="flex-row items-center gap-2 px-[18px] py-3">
                {fromAll ? (
                  <Pressable
                    onPress={() => {
                      setFromAll(false);
                      onMode('all');
                    }}
                    hitSlop={8}
                    accessibilityLabel="Back to filters"
                  >
                    <ChevronLeft size={22} color={colors.ink} strokeWidth={2.2} />
                  </Pressable>
                ) : null}
                <Text className="flex-1 font-xheavy text-[18px] text-ink">Based in or covering</Text>
              </View>
              <ScrollView
                style={{ flexShrink: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: 18,
                  paddingBottom: Math.max(insets.bottom, 14) + 10,
                }}
              >
                <TownRow name="Any location" on={!filters.town} onPress={() => pickTown('')} />
                {towns.map((t) => (
                  <TownRow key={t.slug} name={t.name} count={t.count} on={filters.town === t.slug} onPress={() => pickTown(t.slug)} />
                ))}
              </ScrollView>
            </>
          ) : (
            <>
              <View className="flex-row items-center justify-between px-[18px] py-3">
                <Text className="font-xheavy text-[18px] text-ink">Filters</Text>
                <Pressable onPress={onReset} hitSlop={8}>
                  <Text className="font-heavy text-[13px] text-brand-dark">Clear all</Text>
                </Pressable>
              </View>

              <ScrollView
                style={{ flexShrink: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: 18,
                  paddingBottom: 14,
                  gap: 22,
                }}
              >
                <View>
                  <SectionLabel>Based in</SectionLabel>
                  <Pressable
                    onPress={() => {
                      setFromAll(true);
                      onMode('town');
                    }}
                    className="h-12 flex-row items-center gap-2 rounded-xl bg-[#f2f4f3] px-3.5 active:opacity-80"
                  >
                    <MapPin size={15} color={colors.brand} strokeWidth={2.2} />
                    <Text className="flex-1 font-heavy text-[13.5px] text-ink">{townName ?? 'Any location'}</Text>
                    <ChevronDown size={15} color={colors.mutedSoft} strokeWidth={2.4} />
                  </Pressable>
                </View>

                <View>
                  <SectionLabel>What matters to you</SectionLabel>
                  <View className="flex-row flex-wrap gap-2">
                    {PERKS.map((p) => (
                      <Pill
                        key={p.badge}
                        label={p.label}
                        on={filters.perks.includes(p.badge)}
                        onPress={() => set({ perks: toggle(filters.perks, p.badge) })}
                      />
                    ))}
                  </View>
                </View>

                <View>
                  <SectionLabel>Verified licence</SectionLabel>
                  <View className="gap-2">
                    {LICENSES.map((l) => {
                      const on = filters.licenses.includes(l.value);
                      return (
                        <Pressable
                          key={l.value}
                          onPress={() => set({ licenses: toggle(filters.licenses, l.value) })}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                          className={`flex-row items-center gap-2.5 rounded-xl px-3 py-3 ${on ? 'bg-brand-btn' : 'bg-[#f2f4f3]'}`}
                        >
                          <View className={`h-[22px] w-[22px] items-center justify-center rounded-full ${on ? 'bg-white/20' : 'bg-brand-tint'}`}>
                            <BadgeCheck size={14} color={on ? '#fff' : colors.brandInk} strokeWidth={2.3} />
                          </View>
                          <Text className={`font-heavy text-[13px] ${on ? 'text-white' : 'text-muted'}`}>{l.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View>
                  <SectionLabel>Price per day</SectionLabel>
                  <View className="flex-row flex-wrap gap-2">
                    {PRICES.map((p) => (
                      <Pill
                        key={p.label}
                        label={p.label}
                        on={filters.minPrice === p.min && filters.maxPrice === p.max}
                        onPress={() => set({ minPrice: p.min, maxPrice: p.max })}
                      />
                    ))}
                  </View>
                </View>

                <View>
                  <SectionLabel>Minimum rating</SectionLabel>
                  <View className="flex-row gap-2">
                    {RATINGS.map((r) => (
                      <Segment key={r.label} label={r.label} on={filters.minRating === r.value} onPress={() => set({ minRating: r.value })} />
                    ))}
                  </View>
                </View>

                <View>
                  <SectionLabel>Experience</SectionLabel>
                  <View className="flex-row gap-2">
                    {EXPERIENCE.map((e) => (
                      <Segment key={e.label} label={e.label} on={filters.minExperience === e.value} onPress={() => set({ minExperience: e.value })} />
                    ))}
                  </View>
                </View>

                <View>
                  <SectionLabel>Sort by</SectionLabel>
                  {SORTS.map((s, i) => {
                    const on = filters.sort === s.value;
                    return (
                      <Pressable
                        key={s.value}
                        onPress={() => set({ sort: s.value })}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        className={`flex-row items-center justify-between py-[13px] ${i < SORTS.length - 1 ? 'border-b border-hairline' : ''}`}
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
              </ScrollView>

              <View className="flex-row gap-2.5 border-t border-hairline px-[18px] pt-3.5" style={{ paddingBottom: Math.max(insets.bottom, 14) + 8 }}>
                <Pressable
                  onPress={onReset}
                  className="items-center justify-center rounded-[14px] border-[1.5px] border-[#e2e8ea] px-5 py-[14px] active:bg-chip"
                >
                  <Text className="font-heavy text-[14px] text-ink">Reset</Text>
                </Pressable>
                <Pressable onPress={close} className="flex-1 items-center justify-center rounded-[14px] bg-brand-btn py-[14px] active:bg-brand-press">
                  <Text className="font-xheavy text-[15px] text-white">
                    Show {count} driver{count === 1 ? '' : 's'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

function TownRow({ name, count, on, onPress }: { name: string; count?: number; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      className="flex-row items-center justify-between py-[13px]"
      style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}
    >
      <Text className={`text-[14.5px] ${on ? 'font-heavy text-ink' : 'font-semi text-ink-soft'}`}>
        {name}
        {count !== undefined ? <Text className="font-med text-muted-soft"> {count}</Text> : null}
      </Text>
      {on ? (
        <View className="h-[22px] w-[22px] items-center justify-center rounded-full bg-brand-btn">
          <Check size={13} color="#fff" strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}
