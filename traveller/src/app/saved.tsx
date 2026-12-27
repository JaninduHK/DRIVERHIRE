import { useMemo } from 'react';
import { View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { Header, Body, Card, Empty, Loading, SectionTitle } from '../components/ui';
import { DriverListCard, VehicleListCard } from '../components/cards';
import { useDrivers, useVehicles } from '../hooks/queries';
import { useSaved } from '../lib/saved';
import { useAskForQuote } from '../hooks/useAskForQuote';

export default function Saved() {
  const router = useRouter();
  const drivers = useDrivers();
  const vehicles = useVehicles();
  const saved = useSaved();
  const askForQuote = useAskForQuote();

  const savedDrivers = useMemo(
    () => saved.drivers.map((id) => (drivers.data ?? []).find((d) => d.id === id)).filter((d): d is NonNullable<typeof d> => Boolean(d)),
    [saved.drivers, drivers.data]
  );
  const savedVehicles = useMemo(
    () => saved.vehicles.map((id) => (vehicles.data ?? []).find((v) => v.id === id)).filter((v): v is NonNullable<typeof v> => Boolean(v)),
    [saved.vehicles, vehicles.data]
  );

  return (
    <View className="flex-1 bg-canvas">
      <Header back title="Saved" />
      <Body>
        {drivers.isLoading ? (
          <Loading />
        ) : savedDrivers.length === 0 && savedVehicles.length === 0 ? (
          <Card>
            <Empty title="Nothing saved yet" text="Tap the heart on a driver or vehicle to keep them here." action="Explore all drivers" onAction={() => router.push('/drivers')} />
          </Card>
        ) : (
          <>
            {savedDrivers.length ? <Text className="mx-0.5 font-xheavy text-[16px] text-ink">Drivers</Text> : null}
            {savedDrivers.map((d) => (
              <DriverListCard
                key={d.id}
                driver={d}
                saved
                onToggleSave={() => saved.toggleDriver(d.id)}
                onOpen={() => router.push(`/drivers/${d.id}`)}
                onQuote={() => askForQuote({ id: d.id, name: d.name })}
              />
            ))}
            {savedVehicles.length ? <SectionTitle>Vehicles</SectionTitle> : null}
            {savedVehicles.map((v) => (
              <VehicleListCard key={v.id} vehicle={v} saved onToggleSave={() => saved.toggleVehicle(v.id)} onOpen={() => router.push(`/vehicles/${v.id}`)} />
            ))}
          </>
        )}
      </Body>
    </View>
  );
}
