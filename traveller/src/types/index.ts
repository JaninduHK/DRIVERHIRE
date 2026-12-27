export type Role = 'guest' | 'driver' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  contactNumber?: string;
  address?: string;
  country?: string;
  profilePhoto?: string | null;
  authProvider?: string;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  refreshToken: string;
  user: User;
}

export interface Discount {
  name?: string;
  discountPercent?: number;
  endDate?: string;
}

/** A vehicle card as returned inside GET /drivers (featuredVehicle) and /drivers/:id (vehicles). */
export interface DriverVehicleCard {
  id: string;
  model: string;
  year?: number;
  description?: string;
  pricePerDay: number;
  discountedPricePerDay?: number;
  seats?: number;
  image?: string | null;
  features?: string[];
  activeDiscount?: Discount | null;
}

export interface Driver {
  id: string;
  name: string;
  description?: string;
  address?: string;
  serviceAreas?: string[];
  coverPhoto?: string;
  vehicleCount?: number;
  averagePricePerDay?: number | null;
  featuredVehicle?: DriverVehicleCard | null;
  badges?: string[];
  hasEnglishDriver?: boolean;
  experienceYears?: number | null;
  credentials?: { section: string; text: string; highlight?: boolean }[];
  joinedAt?: string;
  featured?: boolean;
  reviewScore?: number | null;
  reviewCount?: number;
  profilePhoto?: string | null;
  licenseType?: string | null;
  location?: { label?: string } | null;
  notTakingBookings?: boolean;
  activeDiscount?: Discount | null;
  tripAdvisor?: string;
}

export interface Vehicle {
  id: string;
  model: string;
  year?: number;
  description?: string;
  pricePerDay: number;
  discountedPricePerDay?: number;
  seats?: number;
  images?: string[];
  englishSpeakingDriver?: boolean;
  meetAndGreetAtAirport?: boolean;
  fuelAndInsurance?: boolean;
  driverMealsAndAccommodation?: boolean;
  parkingFeesAndTolls?: boolean;
  allTaxes?: boolean;
  driver?: {
    id: string;
    name: string;
    description?: string;
    address?: string;
    profilePhoto?: string | null;
    licenseType?: string | null;
    notTakingBookings?: boolean;
    location?: { label?: string } | null;
    createdAt?: string;
  } | null;
  reviewSummary?: { averageRating?: number | null; totalReviews?: number } | null;
  activeDiscount?: Discount | null;
}

export interface Review {
  id: string;
  travelerName?: string;
  rating: number;
  title?: string;
  comment?: string;
  createdAt?: string;
  publishedAt?: string;
  vehicle?: { id?: string; model?: string } | null;
  images?: string[];
}

export interface Brief {
  id: string;
  startLocation: string;
  endLocation: string;
  startDate: string;
  endDate: string;
  adults?: number;
  children?: number;
  message?: string;
  country?: string;
  status?: 'open' | 'closed' | 'booked' | string;
  offersCount?: number;
  maxOffers?: number | null;
  requiredLicenseType?: string | null;
  createdAt?: string;
}

export interface Offer {
  startDate?: string;
  endDate?: string;
  totalPrice?: number;
  totalKms?: number;
  pricePerExtraKm?: number;
  currency?: string;
  status?: 'pending' | 'accepted' | 'declined' | 'expired' | string;
  expiresAt?: string | null;
  inclusions?: string[] | null;
  assurances?: { licenceVerified?: boolean; insuranceVerified?: boolean } | null;
  vehicle?: { id?: string; _id?: string; model?: string; pricePerDay?: number; images?: string[] } | string | null;
  brief?: string | null;
  discount?: { discountPercent?: number; originalPrice?: number } | null;
}

/** One offer on a quote request, from GET /briefs/:id/offers. */
export interface BriefOffer {
  messageId: string;
  conversationId: string | null;
  sentAt?: string;
  note?: string;
  driver: {
    id: string;
    name: string;
    profilePhoto?: string | null;
    licenseType?: string | null;
    experienceYears?: number | null;
    reviewScore?: number | null;
    reviewCount?: number;
  };
  vehicle: { id: string; model: string; year?: number | null; seats?: number | null; images?: string[] } | null;
  offer: Offer;
}

export interface ConversationDriver {
  id: string;
  name: string;
  profilePhoto?: string | null;
  licenseType?: string | null;
}

export interface Conversation {
  id: string;
  status?: string;
  lastMessageAt?: string;
  updatedAt?: string;
  unreadCount?: number;
  lastMessage?: { body?: string; type?: string; createdAt?: string; mine?: boolean; readByRecipient?: boolean | null } | null;
  latestOffer?: { totalPrice?: number; currency?: string; status?: string; expiresAt?: string | null; sentAt?: string } | null;
  participants?: { traveler?: { id?: string; name?: string } | null; driver?: ConversationDriver | null };
  vehicle?: { id?: string; model?: string; pricePerDay?: number } | null;
}

export interface BriefRequestSnapshot {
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
  sender?: { _id?: string; id?: string; name?: string; role?: Role } | string | null;
  senderRole?: Role;
  type?: 'text' | 'offer' | 'brief' | string;
  offer?: Offer | null;
  briefRequest?: BriefRequestSnapshot | null;
  warning?: string;
  createdAt?: string;
  readByRecipient?: boolean | null;
}

export interface ConversationBooking {
  id: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  totalPrice?: number;
  totalDays?: number;
  vehicleModel?: string | null;
  review?: { rating: number } | null;
}

export interface MessagesResponse {
  messages: ChatMessage[];
  booking: ConversationBooking | null;
  locked?: boolean;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'rejected';

export interface Booking {
  id: string;
  startDate: string;
  endDate: string;
  status: BookingStatus | string;
  totalPrice: number;
  payableTotal?: number;
  discountAmount?: number;
  totalDays?: number;
  pricePerDay?: number;
  paymentNote?: string;
  vehicle?: { id: string; model?: string; pricePerDay?: number; images?: string[] } | null;
  driver?: { id: string; name: string; profilePhoto?: string; contactNumber?: string; email?: string } | null;
  traveler?: { fullName?: string; email?: string; phoneNumber?: string } | null;
  specialRequests?: string;
  startPoint?: string;
  endPoint?: string;
  flightNumber?: string | null;
  arrivalTime?: string | null;
  departureTime?: string | null;
  offerId?: string | null;
  offerInclusions?: string[] | null;
  conversationId?: string | null;
  adults?: number | null;
  children?: number | null;
  passengerSummary?: string;
  review?: { id: string; rating: number; title?: string; comment?: string; status?: string } | null;
  canReview?: boolean;
  createdAt?: string;
}
