// Shared API response types (loosely typed — backend fields are optional-tolerant).

export type Role = 'guest' | 'driver' | 'admin';
export type DriverStatus = 'pending' | 'approved' | 'rejected';
export type LicenseType = 'Tourist Driver' | 'Chauffeur Guide Lecturer' | 'National Guide Lecturer';
export type LicenseStatus = 'pending' | 'approved' | 'rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isVerified: boolean;
  driverStatus?: DriverStatus;
  authProvider?: 'local' | 'google' | 'facebook';
  contactNumber?: string;
  address?: string;
  serviceAreas?: string[];
  description?: string;
  tripAdvisor?: string;
  profilePhoto?: string | null;
  experienceYears?: number;
  driverLocation?: {
    label?: string;
    latitude?: number;
    longitude?: number;
    updatedAt?: string;
  } | null;
  /** "Available today" switch: false hides the driver from the traveller live map. */
  shareLiveLocation?: boolean;
  licenseType?: LicenseType;
  licenseImage?: string | null;
  licenseStatus?: LicenseStatus;
  licenseSubmittedAt?: string | null;
  licenseReviewedAt?: string | null;
  licenseAdminNote?: string | null;
  /** Approved licences can't be resubmitted before this date. */
  licenseExpiresAt?: string | null;
  /** Set while the account is frozen for unpaid commission. */
  commissionFrozenAt?: string | null;
  /** What is unpaid: '2026-12' (a month) or 'trip of 10–12 Jan 2027'. */
  commissionFrozenPeriods?: string[];
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  refreshToken: string;
  user: User;
}

export interface DriverOverview {
  profile: User;
  activity: {
    totalTrips: number;
    upcomingTrips: number;
    rating: number;
    lastUpdated: string;
  };
  onboarding: {
    profileTourCompletedAt: string | null;
    showProfileTour: boolean;
    approvedAt: string | null;
  };
}

export interface VehicleImage {
  url?: string;
  publicId?: string;
}

/** Mirrors INSURANCE_STATE in backend/utils/vehicleInsurance.js. */
export type InsuranceState = 'missing' | 'pending' | 'verified' | 'expiring' | 'expired' | 'rejected';

export interface VehicleInsurance {
  state: InsuranceState;
  status?: 'pending' | 'verified' | 'rejected' | null;
  cardImages?: string[];
  startDate?: string | null;
  endDate?: string | null;
  rejectedReason?: string | null;
  /** Set when an admin asked for the insurance to be verified again. */
  requestedAt?: string | null;
  requestNote?: string | null;
}

export interface Vehicle {
  id: string;
  model: string;
  year: number;
  description?: string;
  pricePerDay: number;
  seats?: number;
  status?: 'pending' | 'approved' | 'rejected' | string;
  images?: (string | VehicleImage)[];
  englishSpeakingDriver?: boolean;
  meetAndGreetAtAirport?: boolean;
  fuelAndInsurance?: boolean;
  driverMealsAndAccommodation?: boolean;
  parkingFeesAndTolls?: boolean;
  allTaxes?: boolean;
  /** Absent on responses from a backend that predates insurance. */
  insurance?: VehicleInsurance;
  /** The plate number; only ever sent to the vehicle's own driver. */
  registrationNumber?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Booking {
  id: string;
  status?: string;
  totalPrice?: number;
  totalDays?: number;
  guests?: number;
  // Who is travelling, e.g. "2 adults · 1 child (age 5)"; '' on older bookings.
  adults?: number | null;
  children?: number | null;
  childAges?: number[];
  passengerSummary?: string;
  startDate?: string;
  endDate?: string;
  pickupLocation?: string;
  dropoffLocation?: string;
  startPoint?: string;
  endPoint?: string;
  route?: string;
  specialRequests?: string;
  flightNumber?: string | null;
  arrivalTime?: string | null;
  departureTime?: string | null;
  traveler?: { id?: string; name?: string; fullName?: string; email?: string; phoneNumber?: string } | null;
  travelerName?: string;
  conversationId?: string | null;
  vehicle?: Vehicle | null;
  vehicleModel?: string;
  vehicleLabel?: string;
  /** The traveller's published review of this trip. */
  review?: { id?: string; rating: number; title?: string; comment?: string; images?: string[]; submittedAt?: string } | null;
  createdAt?: string;
}

export interface Conversation {
  id: string;
  participantName?: string;
  traveler?: { id?: string; name?: string; profilePhoto?: string | null } | null;
  lastMessage?: { body?: string; createdAt?: string; type?: string } | null;
  lastMessagePreview?: string;
  unreadCount?: number;
  updatedAt?: string;
  subtitle?: string;
  /** Traveller booked a different driver, so this thread is read-only for us. */
  locked?: boolean;
}

export interface BriefRequestSnapshot {
  brief?: string;
  startLocation?: string;
  endLocation?: string;
  startDate?: string;
  endDate?: string;
  adults?: number;
  children?: number;
  country?: string;
  message?: string;
}

export interface ChatMessage {
  id: string;
  body?: string;
  senderId?: string;
  senderRole?: Role;
  isMine?: boolean;
  type?: 'text' | 'offer' | 'brief' | string;
  offer?: Offer | null;
  briefRequest?: BriefRequestSnapshot | null;
  createdAt?: string;
  /** The other party has opened the thread since this message landed. */
  readByRecipient?: boolean;
}

export interface Offer {
  id: string;
  status?: string;
  totalPrice?: number;
  totalKms?: number;
  pricePerExtraKm?: number;
  /** Keys from constants/offerInclusions; absent on offers sent before inclusions existed. */
  inclusions?: string[] | null;
  /** Worked out by the server when offers are read; only true values are shown. */
  assurances?: { licenceVerified?: boolean; insuranceVerified?: boolean } | null;
  includedKm?: number; // legacy alias
  extraKmRate?: number; // legacy alias
  vehicle?: Vehicle | null;
  vehicleLabel?: string;
  note?: string;
  startDate?: string;
  endDate?: string;
  /** When an unbooked offer lapses; the hourly sweep then flips status. */
  expiresAt?: string | null;
}

export interface Brief {
  id: string;
  // Fields as returned by the backend brief shape.
  startLocation?: string;
  endLocation?: string;
  startDate?: string;
  endDate?: string;
  adults?: number;
  children?: number;
  country?: string;
  message?: string;
  offersCount?: number;
  maxOffers?: number | null;
  requiredLicenseType?: string | null;
  eligibility?: { canRespond: boolean; reason: string | null };
  traveler?: { id?: string; name?: string; email?: string } | string | null;
  status?: string;
  createdAt?: string;
  hasResponded?: boolean;
  isOwner?: boolean;
  // Legacy/optional aliases (kept for compatibility).
  title?: string;
  route?: string;
  guests?: number;
  budget?: number;
  budgetHint?: string;
  description?: string;
}

export interface EarningsBooking {
  id?: string;
  travelerName?: string;
  startDate?: string;
  endDate?: string;
  totalPrice?: number;
  driverEarnings?: number;
  commissionBaseRate?: number;
}

export interface BankDetails {
  accountName?: string;
  accountNumber?: string;
  bankName?: string;
  branch?: string;
  swiftCode?: string;
  referenceNote?: string;
}

/** Commission on one trip (trips starting from 2027). */
export interface TripCommission {
  id: string;
  bookingId: string;
  travellerName: string;
  datesLabel: string;
  gross: number;
  amount: number;
  lateFee: number;
  lateInterest: number;
  totalDue: number;
  dueAt: string;
  overdue: boolean;
  status: 'open' | 'submitted' | 'paid' | 'held';
  rejectionNote: string;
}

export interface TripCommissions {
  unpaid: TripCommission[];
  inReview: TripCommission[];
  held: TripCommission[];
  paid: TripCommission[];
  totalDue: number;
  /** Still owed on the monthly system; `month` is the oldest unpaid one (YYYY-MM). */
  monthlyDue: { total: number; month: string | null };
  bankDetails?: BankDetails;
}

type VersionRule = { min: string; latest: string };
export type AppVersions = { android: VersionRule; ios: VersionRule };

export interface EarningsSummary {
  period?: { value?: string; label?: string; commissionDueDate?: string; slipUploadAllowed?: boolean; slipUploadOpensLabel?: string };
  totals?: {
    totalGross?: number;
    driverEarnings?: number;
    /** All trips ending in the month, including those with per-trip commission. */
    allTripsEarnings?: number;
    commissionDue?: number;
    commissionRate?: number;
    effectiveCommissionRate?: number;
    bookingCount?: number;
  };
  commission?: { id?: string; status?: string; paymentSlipUrl?: string };
  bookings?: EarningsBooking[];
  bankDetails?: BankDetails;
  discount?: {
    name?: string;
    discountPercent?: number;
    discountRate?: number;
    status?: string;
    startDate?: string;
    endDate?: string;
  } | null;
}

export interface EarningsHistoryEntry {
  period?: { value?: string; label?: string };
}
