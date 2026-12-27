import { BadgeCheck, Crown } from 'lucide-react-native';

// Same colours as the website's licence badges (frontend/src/constants/driverLicense.js).
export const LICENSE_STYLE: Record<string, { label: string; bg: string; fg: string; icon: string; Icon: typeof BadgeCheck }> = {
  'Tourist Driver': { label: 'Tourist Driver', bg: '#eff6ff', fg: '#1d4ed8', icon: '#2563eb', Icon: BadgeCheck },
  'Chauffeur Guide Lecturer': { label: 'Chauffeur Guide', bg: '#fffbeb', fg: '#b45309', icon: '#b45309', Icon: Crown },
  'National Guide Lecturer': { label: 'National Guide', bg: '#ecfdf5', fg: '#047857', icon: '#047857', Icon: BadgeCheck },
};

export const licenseStyle = (type?: string | null) => (type ? LICENSE_STYLE[type] : undefined);
