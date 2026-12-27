import { useLocalSearchParams } from 'expo-router';
import { DriverProfileView } from '../../components/DriverProfileView';

// The driver profile opened from a chat: slides up over the conversation (see _layout).
export default function ChatDriverProfile() {
  const { id, vehicleId } = useLocalSearchParams<{ id: string; vehicleId?: string }>();
  return <DriverProfileView id={String(id)} fromChat chatVehicleId={vehicleId ? String(vehicleId) : undefined} />;
}
