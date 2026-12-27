import { useMemo, useState } from 'react';
import { View, Text, FlatList, RefreshControl, Pressable, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { CalendarDays } from 'lucide-react-native';
import { Header, Loading, ErrorState, Empty } from '../../components/ui';
import { VehicleListCard } from '../../components/cards';
import { DatePickerField } from '../../components/DatePickerField';
import { ChipScroller, FilterSearchBar, FilterSheetShell, MenuChip, Pill, QuickChip, Segment, SheetLabel, SortList } from '../../components/Filters';
import { useVehicles } from '../../hooks/queries';
import { useSaved } from '../../lib/saved';
import { vehicleRate } from '../../lib/catalog';
import { shortRange } from '../../lib/trip';
import { colors } from '../../theme/colors';

// Same filters as the website's vehicle list (frontend/src/pages/VehicleCatalog.jsx).
// Dates go to the server (only vehicles free on those dates come back); the rest
// filter the loaded list on the phone.
const SEATS = [
  { value: 0, label: 'Any' },
  { value: 2, label: '2+' },
  { value: 3, label: '3+' },
  { value: 4, label: '4+' },
  { value: 6, label: '6+' },
];
const PRICES = [
  { label: 'Any', min: 0, max: 0 },
  { label: 'Under $50', min: 0, max: 50 },
  { label: '$50 – $80', min: 50, max: 80 },
  { label: '$80+', min: 80, max: 0 },
];
const RATINGS = [
  { value: 0, label: 'Any' },
  { value: 4, label: '4.0★ +' },
  { value: 4.5, label: '4.5★ +' },
];
type Sort = 'recommended' | 'priceAsc' | 'priceDesc' | 'rating';
const SORTS: { value: Sort; label: string }[] = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'priceAsc', label: 'Price: low to high' },
  { value: 'priceDesc', label: 'Price: high to low' },
  { value: 'rating', label: 'Top rated' },
];

type Filters = {
  search: string;
  start: string;
  end: string;
  minSeats: number;
  minPrice: number;
  maxPrice: number;
  minRating: number;
  sort: Sort;
};

const EMPTY: Filters = { search: '', start: '', end: '', minSeats: 0, minPrice: 0, maxPrice: 0, minRating: 0, sort: 'recommended' };

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const isoDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export default function AllVehicles() {
  const router = useRouter();
  const { isSavedVehicle, toggleVehicle } = useSaved();
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [sheet, setSheet] = useState(false);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  const datesOn = Boolean(filters.start && filters.end && filters.end >= filters.start);
  const { data, isLoading, isError, refetch, isRefetching, isFetching, isPlaceholderData } = useVehicles(
    datesOn ? { startDate: filters.start, endDate: filters.end } : {}
  );
  const updating = isFetching && isPlaceholderData;

  const list = useMemo(() => {
    const term = filters.search.trim().toLowerCase();
    const result = (data ?? []).filter((v) => {
      if (v.driver?.notTakingBookings) return false;
      if (filters.minSeats && (v.seats ?? 0) < filters.minSeats) return false;
      const rate = vehicleRate(v) ?? 0;
      if (filters.minPrice && rate < filters.minPrice) return false;
      if (filters.maxPrice && rate > filters.maxPrice) return false;
      if (filters.minRating && (v.reviewSummary?.averageRating ?? 0) < filters.minRating) return false;
      if (term) {
        const hay = [v.model, v.year, v.driver?.name, v.driver?.location?.label, v.driver?.address].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    // "Recommended" keeps the server's order.
    if (filters.sort === 'priceAsc') result.sort((a, b) => (vehicleRate(a) ?? 0) - (vehicleRate(b) ?? 0));
    if (filters.sort === 'priceDesc') result.sort((a, b) => (vehicleRate(b) ?? 0) - (vehicleRate(a) ?? 0));
    if (filters.sort === 'rating')
      result.sort(
        (a, b) =>
          (b.reviewSummary?.averageRating ?? 0) - (a.reviewSummary?.averageRating ?? 0) ||
          (b.reviewSummary?.totalReviews ?? 0) - (a.reviewSummary?.totalReviews ?? 0)
      );
    return result;
  }, [data, filters]);

  const priceOn = Boolean(filters.minPrice || filters.maxPrice);
  const activeCount = (datesOn ? 1 : 0) + (filters.minSeats ? 1 : 0) + (priceOn ? 1 : 0) + (filters.minRating ? 1 : 0) + (filters.sort !== 'recommended' ? 1 : 0);
  const anyFilter = activeCount > 0 || Boolean(filters.search) || Boolean(filters.start || filters.end);
  const sortLabel = SORTS.find((s) => s.value === filters.sort)?.label ?? 'Sort';

  return (
    <View className="flex-1 bg-canvas">
      <Header title="All vehicles" back />
      <View className="flex-1 overflow-hidden rounded-t-[26px] bg-canvas" style={{ marginTop: -26 }}>
        <View className="border-b border-hairline bg-canvas">
          <FilterSearchBar
            value={filters.search}
            onChangeText={(search) => set({ search })}
            placeholder="Model, driver or city"
            activeCount={activeCount}
            onOpenFilters={() => setSheet(true)}
            label="Search vehicles"
          />
          <ChipScroller>
            {datesOn ? (
              <QuickChip
                on
                onPress={() => set({ start: '', end: '' })}
                icon={<CalendarDays size={14} color="#fff" strokeWidth={2.2} />}
                label={shortRange(filters.start, filters.end)}
              />
            ) : (
              <MenuChip label="Dates" onPress={() => setSheet(true)} />
            )}
            {filters.minSeats ? (
              <QuickChip on onPress={() => set({ minSeats: 0 })} label={`${filters.minSeats}+ seats`} />
            ) : (
              <MenuChip label="Seats" onPress={() => setSheet(true)} />
            )}
            {priceOn ? (
              <QuickChip
                on
                onPress={() => set({ minPrice: 0, maxPrice: 0 })}
                label={`$${filters.minPrice || 0}${filters.maxPrice ? `–$${filters.maxPrice}` : '+'}`}
              />
            ) : (
              <MenuChip label="Price" onPress={() => setSheet(true)} />
            )}
            {filters.minRating ? (
              <QuickChip on onPress={() => set({ minRating: 0 })} label={`${filters.minRating}★ +`} />
            ) : (
              <MenuChip label="Rating" onPress={() => setSheet(true)} />
            )}
            {filters.sort !== 'recommended' ? (
              <QuickChip on onPress={() => set({ sort: 'recommended' })} label={sortLabel} />
            ) : (
              <MenuChip label="Sort" onPress={() => setSheet(true)} />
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
            keyExtractor={(v) => v.id}
            contentContainerStyle={{ padding: 16, paddingTop: 14, gap: 12, paddingBottom: 32 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={<RefreshControl refreshing={isRefetching && !updating} onRefresh={refetch} tintColor={colors.brand} colors={[colors.brand]} />}
            ListHeaderComponent={
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Text className="font-xheavy text-[12px] uppercase tracking-[0.6px] text-muted-soft">
                    {list.length} vehicle{list.length === 1 ? '' : 's'}
                    {datesOn ? ` free ${shortRange(filters.start, filters.end)}` : ''}
                  </Text>
                  {updating ? <ActivityIndicator size="small" color={colors.brand} /> : null}
                </View>
                {anyFilter ? (
                  <Pressable onPress={() => setFilters(EMPTY)} hitSlop={8}>
                    <Text className="font-heavy text-[12.5px] text-brand-dark">Clear filters</Text>
                  </Pressable>
                ) : null}
              </View>
            }
            ListEmptyComponent={
              <Empty
                title="No vehicles match"
                text={datesOn ? 'None free on these dates with these filters. Try other dates or fewer filters.' : 'Try another search, or clear some filters.'}
              />
            }
            renderItem={({ item }) => (
              <VehicleListCard
                vehicle={item}
                saved={isSavedVehicle(item.id)}
                onToggleSave={() => toggleVehicle(item.id)}
                onOpen={() => router.push(`/vehicles/${item.id}`)}
              />
            )}
          />
        )}
      </View>

      <FilterSheetShell
        visible={sheet}
        onClose={() => setSheet(false)}
        onReset={() => setFilters((f) => ({ ...EMPTY, search: f.search }))}
        showLabel={updating ? 'Checking dates…' : `Show ${list.length} vehicle${list.length === 1 ? '' : 's'}`}
      >
        <View>
          <SheetLabel>Trip dates</SheetLabel>
          <View className="flex-row gap-2.5">
            <DatePickerField
              label="Start"
              value={filters.start}
              minimumDate={new Date()}
              onChange={(iso) => set({ start: iso, end: filters.end && filters.end < iso ? iso : filters.end })}
              className="flex-1"
            />
            <DatePickerField
              label="End"
              value={filters.end}
              minimumDate={filters.start ? isoDate(filters.start) : isoDate(todayIso())}
              onChange={(iso) => set({ end: iso })}
              className="flex-1"
            />
          </View>
          <Text className="mt-2 font-med text-[12.5px] text-muted">
            {datesOn ? 'Showing only vehicles that are free on these dates.' : 'Pick both dates to see only vehicles that are free.'}
          </Text>
        </View>

        <View>
          <SheetLabel>Seats</SheetLabel>
          <View className="flex-row gap-2">
            {SEATS.map((o) => (
              <Segment key={o.label} label={o.label} on={filters.minSeats === o.value} onPress={() => set({ minSeats: o.value })} />
            ))}
          </View>
        </View>

        <View>
          <SheetLabel>Price per day</SheetLabel>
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
          <SheetLabel>Rating</SheetLabel>
          <View className="flex-row gap-2">
            {RATINGS.map((r) => (
              <Segment key={r.label} label={r.label} on={filters.minRating === r.value} onPress={() => set({ minRating: r.value })} />
            ))}
          </View>
        </View>

        <View>
          <SheetLabel>Sort by</SheetLabel>
          <SortList options={SORTS} value={filters.sort} onChange={(sort) => set({ sort })} />
        </View>
      </FilterSheetShell>
    </View>
  );
}
