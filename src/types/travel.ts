export type UserRole = 'customer' | 'agent' | 'admin';
export type AgentStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'suspended';
export type EmailDeliveryStatus = 'Sent' | 'Failed' | 'Not Configured' | 'Pending';

export interface UserProfile {
  uid: string;
  customerId?: string;
  email: string;
  fullName: string;
  mobile: string;
  role: UserRole;
  agentStatus: AgentStatus;
  authProvider?: 'password' | 'google';
  emailVerified?: boolean;
  registeredAtIso?: string;
  registrationEmailStatus?: EmailDeliveryStatus;
  welcomeEmailStatus?: EmailDeliveryStatus;
  emailDeliveryNote?: string;
  agencyName?: string;
  ownerName?: string;
  officeAddress?: string;
  city?: string;
  state?: string;
  gstin?: string;
  pan?: string;
  website?: string;
  creditLimit?: number;
  creditUsed?: number;
  termsAccepted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PackageScope = 'domestic' | 'international';
export type PackageCategory =
  | 'Honeymoon'
  | 'Family'
  | 'Group Tours'
  | 'Luxury'
  | 'Adventure'
  | 'Weekend Getaways';

export interface ItineraryDay {
  day: number;
  title: string;
  description: string;
}

export interface TravelPackage {
  id: string;
  slug: string;
  title: string;
  scope: PackageScope;
  region: string;
  destination: string;
  category: PackageCategory;
  durationNights: number;
  durationDays: number;
  durationLabel: string;
  startingPriceInr: number;
  priceDisplayMode: 'fixed' | 'enquire';
  hotelCategory: '3 Star' | '4 Star' | '5 Star' | 'Boutique Luxury';
  mealPlan: 'EP' | 'CP' | 'MAP' | 'AP';
  transport: 'Private' | 'Shared';
  transfers: 'Included' | 'Excluded';
  availability: 'Available' | 'On Request' | 'Sold Out';
  published: boolean;
  featured: boolean;
  imageUrl: string;
  summary: string;
  sightseeing: string[];
  inclusions: string[];
  exclusions: string[];
  cancellationPolicy: string;
  itinerary: ItineraryDay[];
  updatedAt?: unknown;
}

export interface AgentPackageRate {
  packageId: string;
  b2bRateInr: number;
  commissionNote: string;
  minPax: number;
  validUntil: string;
  updatedAt?: unknown;
}

export type PaymentStatus =
  | 'Pending'
  | 'Verification Pending'
  | 'Advance Paid'
  | 'Partially Paid'
  | 'Fully Paid'
  | 'Failed'
  | 'Refunded'
  | 'Partially Refunded';

export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Cancellation Requested'
  | 'Cancelled';

export interface BookingRecord {
  bookingId: string;
  userId: string;
  channel: 'B2C' | 'B2B';
  agencyName?: string;
  packageId: string;
  packageTitle: string;
  destination: string;
  durationLabel: string;
  travelDate: string;
  returnDate: string;
  adults: number;
  children: number;
  rooms?: number;
  childAges?: string;
  roomConfig: string;
  tripType?: string;
  budgetRange?: string;
  leadName: string;
  mobile: string;
  email: string;
  specialRequirements?: string;
  totalAmountInr: number;
  amountPaidInr: number;
  balanceAmountInr: number;
  claimedAmountInr?: number;
  couponCode?: string;
  discountInr: number;
  paymentStatus: PaymentStatus;
  bookingStatus: BookingStatus;
  paymentOrderId?: string;
  paymentTransactionId?: string;
  paymentSignature?: string;
  paymentMethod?: string;
  upiUtrNumber?: string;
  paymentScreenshotUrl?: string;
  termsAccepted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EnquiryType =
  | 'package'
  | 'custom_trip'
  | 'hotel'
  | 'flight'
  | 'visa'
  | 'insurance'
  | 'contact'
  | 'callback'
  | 'newsletter'
  | 'b2b_quote';

export interface EnquiryRecord {
  id?: string;
  enquiryCode?: string;
  userId: string;
  type: EnquiryType;
  name: string;
  email: string;
  mobile: string;
  destination: string;
  packageTitle?: string;
  scope?: string;
  source?: string;
  travelDate?: string;
  travellers?: string;
  budget?: string;
  message: string;
  status: 'New' | 'In Progress' | 'Quoted' | 'Closed';
  adminNotes?: string;
  submittedAtIso?: string;
  emailNotificationStatus?: EmailDeliveryStatus;
  emailMessageId?: string;
  emailDeliveryError?: string;
  createdAt?: unknown;
}

export interface EnquirySubmitResult {
  id: string;
  enquiryCode: string;
  emailNotificationStatus: EmailDeliveryStatus;
  emailMessageId?: string;
  emailDeliveryError?: string;
}

export interface EmailLogRecord {
  id: string;
  userId: string;
  event: string;
  recipientEmail: string;
  subject: string;
  relatedId?: string;
  status: EmailDeliveryStatus;
  provider: string;
  providerMessageId?: string;
  errorMessage?: string;
  createdAtIso: string;
  createdAt?: unknown;
}

export interface AuthDiagnosticsInfo {
  provider: string;
  projectId: string;
  authDomain: string;
  callbackUri: string;
  currentHost: string;
  requiredAuthorizedDomains: string[];
  activeAuthorizedDomains?: string[];
  missingAuthorizedDomains?: string[];
  emailConfigured: boolean;
  emailProvider: string;
  senderDomain: string;
  adminNotificationEmail: string;
}

export interface ReviewRecord {
  id?: string;
  userId: string;
  bookingId: string;
  authorName: string;
  destination: string;
  rating: number;
  comment: string;
  status: 'Pending' | 'Published' | 'Rejected';
  createdAt?: unknown;
}

export interface CouponRecord {
  id?: string;
  code: string;
  discountPercent: number;
  maxDiscountInr: number;
  description: string;
  active: boolean;
  validUntil: string;
}

export interface TravelGuide {
  id: string;
  slug: string;
  title: string;
  category: string;
  readTime: string;
  excerpt: string;
  content: string;
  imageUrl: string;
  published: boolean;
  publishedAt: string;
}

export interface DestinationEntry {
  region: string;
  destinations: string[];
  scope: PackageScope;
  imageUrl: string;
}

export interface ManagedDestination {
  id: string;
  name: string;
  scope: PackageScope;
  region: string;
  highlights: string[];
  description: string;
  imageUrl: string;
  featured: boolean;
  active: boolean;
  updatedAt?: unknown;
}

export type UpiVerificationStatus = 'Pending' | 'Paid' | 'Partially Paid' | 'Failed';

export interface PaymentSubmission {
  id: string;
  bookingId: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  destination: string;
  packageTitle: string;
  totalAmountInr: number;
  claimedAmountInr: number;
  verifiedAmountInr: number;
  paymentMethod: 'UPI Payment' | 'Scan & Pay QR Code';
  upiId: string;
  utrNumber: string;
  screenshotUrl: string;
  verificationStatus: UpiVerificationStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BookHolidayContext {
  destination?: string;
  startDate?: string;
  endDate?: string;
  adults?: number;
  children?: number;
  rooms?: number;
  tripType?: string;
  budgetRange?: string;
  specialRequirements?: string;
}

export type AppRoute =
  | 'home'
  | 'book'
  | 'domestic'
  | 'international'
  | 'collections'
  | 'package-detail'
  | 'customize'
  | 'services'
  | 'about'
  | 'contact'
  | 'blog'
  | 'gallery'
  | 'faq'
  | 'portal'
  | 'legal';
