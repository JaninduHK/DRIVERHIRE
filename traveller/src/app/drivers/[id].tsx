import { useLocalSearchParams } from 'expo-router';
import { DriverProfileView } from '../../components/DriverProfileView';

export default function DriverProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DriverProfileView id={String(id)} />;
}
