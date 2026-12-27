import type { Driver, Vehicle } from '../types';

export const LICENSE_LABEL: Record<string, string> = {
  'Tourist Driver': 'SLTDA tourist driver',
  'Chauffeur Guide Lecturer': 'SLTDA chauffeur guide',
  'National Guide Lecturer': 'SLTDA national guide',
};

export const driverBase = (d: Pick<Driver, 'address' | 'location'>) => d.location?.label || d.address || 'Sri Lanka';

export const driverTag = (d: Pick<Driver, 'licenseType'>) =>
  (d.licenseType && LICENSE_LABEL[d.licenseType]) || 'Private driver';

export const driverRate = (d: Driver) =>
  d.featuredVehicle?.discountedPricePerDay || d.featuredVehicle?.pricePerDay || d.averagePricePerDay || null;

export const vehicleRate = (v: Pick<Vehicle, 'pricePerDay' | 'discountedPricePerDay'>) => v.discountedPricePerDay || v.pricePerDay;

export const vehicleImage = (v: Pick<Vehicle, 'images'>) => (v.images ?? []).find(Boolean) ?? null;

// Vehicle inclusions, in the order shown on the website.
export const VEHICLE_INCLUSIONS: { key: keyof Vehicle; label: string }[] = [
  { key: 'englishSpeakingDriver', label: 'English-speaking driver' },
  { key: 'meetAndGreetAtAirport', label: 'Airport meet and greet' },
  { key: 'fuelAndInsurance', label: 'Fuel and insurance' },
  { key: 'parkingFeesAndTolls', label: 'Parking and tolls' },
  { key: 'driverMealsAndAccommodation', label: 'Driver meals and stay' },
  { key: 'allTaxes', label: 'All taxes' },
];

/** Same order the website uses for the driver features on GET /drivers (badges). */
export const BADGE_TO_LABEL: Record<string, string> = {
  'English speaking': 'English-speaking driver',
  'Airport meet & greet': 'Airport meet and greet',
  'Fuel & insurance included': 'Fuel and insurance',
  'Parking & tolls covered': 'Parking and tolls',
  'Meals & accommodation covered': 'Driver meals and stay',
  'All taxes included': 'All taxes',
};
