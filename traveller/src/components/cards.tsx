import { View, Text, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Heart, Star } from 'lucide-react-native';
import { Avatar } from './Avatar';
import { Btn, Card, Fact, Price, Rating } from './ui';
import { driverBase, driverRate, driverTag, vehicleImage, vehicleRate } from '../lib/catalog';
import { colors } from '../theme/colors';
import type { Driver, Vehicle } from '../types';

export function HeartButton({ saved, onPress, label }: { saved: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={saved ? `Remove ${label} from saved` : `Save ${label}`}
      accessibilityState={{ selected: saved }}
      className="-mr-2 -mt-1.5 h-11 w-11 items-center justify-center"
    >
      <Heart size={21} color={saved ? colors.danger : colors.muted} fill={saved ? colors.danger : 'none'} strokeWidth={1.8} />
    </Pressable>
  );
}

/** Home rail card: photo on top, name, rating, rate. */
export function DriverRailCard({ driver, onPress }: { driver: Driver; onPress: () => void }) {
  const photo = driver.featuredVehicle?.image || null;
  return (
    <Card pad={false} className="w-[176px] overflow-hidden" onPress={onPress}>
      {/* Square, so a profile photo shows whole. */}
      <View style={{ aspectRatio: 1 }} className="bg-chip">
        {driver.profilePhoto ? (
          <Image source={{ uri: driver.profilePhoto }} style={{ width: "100%", height: "100%" }} contentFit="cover" contentPosition="top" transition={150} />
        ) : photo ? (
          <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} />
        ) : null}
        {driver.reviewScore ? (
          <View
            className="absolute left-2.5 top-2.5 flex-row items-center gap-1 rounded-lg px-2 py-1"
            style={{ backgroundColor: 'rgba(15,31,45,0.84)' }}
            accessibilityLabel={`Rated ${driver.reviewScore.toFixed(1)}`}
          >
            <Star size={11} color={colors.star} fill={colors.star} strokeWidth={0} />
            <Text className="font-heavy text-[11.5px] text-white">{driver.reviewScore.toFixed(1)}</Text>
          </View>
        ) : null}
      </View>
      <View className="px-[13px] pb-3 pt-2.5">
        <Text className="font-xheavy text-[14.5px] text-ink" numberOfLines={1}>
          {driver.name}
        </Text>
        <Text className="mb-[3px] mt-px font-med text-[12.5px] text-muted" numberOfLines={1}>
          {driverTag(driver)}, {driverBase(driver)}
        </Text>
        <Price value={driverRate(driver)} />
      </View>
    </Card>
  );
}

export function VehicleRailCard({ vehicle, onPress }: { vehicle: Vehicle; onPress: () => void }) {
  const img = vehicleImage(vehicle);
  return (
    <Card pad={false} className="w-[206px] overflow-hidden" onPress={onPress}>
      <View style={{ height: 106 }} className="bg-chip">
        {img ? <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} /> : null}
        {vehicle.seats ? <SeatsLabel seats={vehicle.seats} /> : null}
      </View>
      <View className="px-[13px] pb-3 pt-2.5">
        <Text className="font-xheavy text-[14.5px] text-ink" numberOfLines={1}>
          {vehicle.model}
        </Text>
        <Text className="mb-[3px] mt-px font-med text-[12.5px] text-muted" numberOfLines={1}>
          {vehicle.driver?.name ? `with ${vehicle.driver.name}` : 'With driver'}
        </Text>
        <Price value={vehicleRate(vehicle)} />
      </View>
    </Card>
  );
}

export function SeatsLabel({ seats }: { seats: number }) {
  return (
    <View className="absolute left-2.5 top-2.5 rounded-lg px-2 py-1" style={{ backgroundColor: 'rgba(15,31,45,0.84)' }}>
      <Text className="font-heavy text-[11.5px] text-white">
        {seats} seat{seats === 1 ? '' : 's'}
      </Text>
    </View>
  );
}

/** List card used on All drivers and Saved drivers. */
export function DriverListCard({
  driver,
  saved,
  onToggleSave,
  onOpen,
  onQuote,
}: {
  driver: Driver;
  saved: boolean;
  onToggleSave: () => void;
  onOpen: () => void;
  onQuote: () => void;
}) {
  const years = driver.experienceYears;
  return (
    <Card className="p-3.5">
      <Pressable onPress={onOpen} className="flex-row items-center gap-[11px]">
        <Avatar name={driver.name} uri={driver.profilePhoto} size={56} rounded={16} />
        <View className="min-w-0 flex-1">
          <Text className="font-xheavy text-[15.5px] text-ink" numberOfLines={1}>
            {driver.name}
          </Text>
          <Text className="font-med text-[12.5px] text-muted" numberOfLines={1}>
            {driverBase(driver)}
            {years ? `, ${years} year${years === 1 ? '' : 's'} driving` : ''}
          </Text>
        </View>
        <HeartButton saved={saved} onPress={onToggleSave} label={driver.name} />
      </Pressable>
      <View className="mt-2.5 flex-row flex-wrap gap-1.5">
        <Fact>
          <Rating score={driver.reviewScore} count={driver.reviewCount || undefined} size={12} />
        </Fact>
        <Fact>{driverTag(driver)}</Fact>
        {driver.vehicleCount ? <Fact>{`${driver.vehicleCount} vehicle${driver.vehicleCount === 1 ? '' : 's'}`}</Fact> : null}
      </View>
      <View className="mt-3 flex-row items-center gap-[7px]">
        <View className="flex-1">
          <Price value={driverRate(driver)} big />
        </View>
        <Btn title="View profile" variant="secondary" onPress={onOpen} className="px-[11px]" />
        <Btn title="Ask for quote" onPress={onQuote} className="px-[11px]" disabled={driver.notTakingBookings} />
      </View>
    </Card>
  );
}

export function VehicleListCard({
  vehicle,
  saved,
  onToggleSave,
  onOpen,
}: {
  vehicle: Vehicle;
  saved: boolean;
  onToggleSave: () => void;
  onOpen: () => void;
}) {
  const img = vehicleImage(vehicle);
  return (
    <Card pad={false} className="overflow-hidden" onPress={onOpen}>
      <View style={{ height: 158 }} className="bg-chip">
        {img ? <Image source={{ uri: img }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} /> : null}
        {vehicle.seats ? <SeatsLabel seats={vehicle.seats} /> : null}
      </View>
      <View className="px-3.5 pb-3.5 pt-3">
        <View className="flex-row items-start gap-2">
          <View className="min-w-0 flex-1">
            <Text className="font-xheavy text-[15.5px] text-ink" numberOfLines={1}>
              {vehicle.model}
              {vehicle.year ? ` (${vehicle.year})` : ''}
            </Text>
            <View className="mt-0.5 flex-row items-center gap-2">
              <Text className="font-med text-[12.5px] text-muted" numberOfLines={1}>
                {vehicle.driver?.name ? `with ${vehicle.driver.name}` : 'With driver'}
              </Text>
              <Rating score={vehicle.reviewSummary?.averageRating} count={vehicle.reviewSummary?.totalReviews || undefined} size={12} />
            </View>
          </View>
          <HeartButton saved={saved} onPress={onToggleSave} label={vehicle.model} />
        </View>
        <View className="mt-2 flex-row items-center justify-between">
          <Price value={vehicleRate(vehicle)} big />
          <Text className="font-heavy text-[13px] text-brand-deep">View details</Text>
        </View>
      </View>
    </Card>
  );
}
