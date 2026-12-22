export type AppTab = 'home' | 'bookings' | 'chats' | 'profile';

export type AppRole = 'client' | 'provider' | 'admin';

export type BookingStatus = 'Imethibitishwa' | 'Imekamilika' | 'Imeghairiwa';

export type LocationType = 'Studio' | 'Nyumbani';

export type Specialty =
  | 'Swedish'
  | 'Deep Tissue'
  | 'Hot Stone'
  | 'Aromatherapy'
  | 'Sports';

export interface UserProfile {
  userId: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  role: 'client' | 'therapist';
  therapistId?: string;
  blocked?: boolean;
  blockedReason?: string;
  blockedAt?: number;
  createdAt?: number;
  updatedAt?: number;
}

export interface TherapistService {
  id: string;
  name: string;
  specialty: Specialty;
  durationMin: number;
  priceTsh: number;
  description: string;
}

export interface Therapist {
  id: string;
  name: string;
  title: string;
  city: string;
  area: string;
  rating: number;
  reviewCount: number;
  experienceYears: number;
  verified: boolean;
  featured: boolean;
  homeService: boolean;
  studioAvailable: boolean;
  responseTime: string;
  languages: string[];
  specialties: Specialty[];
  bio: string;
  photo: string;
  gallery: { url: string; alt: string }[];
  services: TherapistService[];
  availableSlots: string[];
  studioAddress: string;
}

export interface Booking {
  id: string;
  userId: string;
  clientName: string;
  therapistId: string;
  therapistName: string;
  serviceName: string;
  priceTsh: number;
  durationMin: number;
  date: string;
  timeSlot: string;
  locationType: LocationType;
  address: string;
  notes: string;
  status: BookingStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Review {
  id: string;
  userId: string;
  authorName: string;
  therapistId: string;
  rating: number;
  comment: string;
  createdAtMs: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  role: 'client' | 'therapist' | 'system';
  ts: number;
}

export interface Conversation {
  id: string;
  conversationId: string;
  clientId: string;
  clientName: string;
  therapistId: string;
  therapistName: string;
  lastMessage: string;
  lastSenderId: string;
  lastSenderRole: 'client' | 'therapist' | 'system';
  unreadByProvider: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export type ReportStatus = 'Imepokelewa' | 'Inashughulikiwa' | 'Imetatuliwa';

export const PROBLEM_CATEGORIES = [
  'Fundi hakufika',
  'Fundi alichelewa sana',
  'Sehemu haikuwa salama',
  'Fundi aliniomba namba / WhatsApp',
  'Fundi aliniomba pesa nyingi kuliko tulivyokubaliana',
  'Tabia mbaya / Kunisumbua',
  'Nyingine',
] as const;

export interface ProblemReport {
  id: string;
  userId: string;
  reporterName: string;
  therapistId: string;
  therapistName: string;
  category: string;
  details: string;
  status: ReportStatus;
  createdAtMs: number;
}

export type ProviderApprovalStatus = 'draft' | 'pending' | 'approved' | 'rejected';

export interface ProviderPhoto {
  id: string;
  userId: string;
  caption: string;
  dataUrl: string;
  isCover: boolean;
  order: number;
  createdAtMs: number;
}

export interface ProviderProfile {
  userId: string;
  name: string;
  title: string;
  city: string;
  area: string;
  bio: string;
  experienceYears: number;
  languages: string;
  studioAvailable: boolean;
  studioAddress: string;
  homeService: boolean;
  specialties: Specialty[];
  primaryServiceName: string;
  priceFromTsh: number;
  durationMin: number;
  extraServicesNote: string;
  coverPhoto: string;
  photoCount: number;
  status: ProviderApprovalStatus;
  verified: boolean;
  adminNote: string;
  submittedAtMs?: number;
  approvedAtMs?: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AppConfig {
  heroTitle: string;
  heroSubtitle: string;
  safetyBannerSw: string;
  safetyBannerEn: string;
  adminPhoneDisplay: string;
  announcement: string;
  announcementActive: boolean;
  citiesText: string;
  hiddenFeaturedIds: string;
  updatedAtMs?: number;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  heroTitle: 'Tiba ya mwili ya kitaalamu, popote ulipo.',
  heroSubtitle:
    'Chagua mtaalamu aliyethibitishwa, weka miadi kwa dakika moja, au zungumza naye moja kwa moja.',
  safetyBannerSw:
    'KWA MKUTANO WA KWANZA, LAZIMA IWE KWENYE HOTEL AU LODGE AMBAYO MTEJA NA MTOA HUDUMA MTAKUBALIANA BAADA YA KUCHAT, AU KWENYE OFISI YA MTOA HUDUMA KAMA ANA OFISI (KWA USALAMA).',
  safetyBannerEn:
    "FOR THE FIRST MEETING, IT MUST BE AT A HOTEL OR LODGE AGREED UPON BY THE CLIENT AND THE SERVICE PROVIDER AFTER CHATTING, OR AT THE SERVICE PROVIDER'S OFFICE IF THEY HAVE AN OFFICE (FOR SAFETY).",
  adminPhoneDisplay: '+255 712 345 678',
  announcement: '',
  announcementActive: false,
  citiesText: 'Dar es Salaam, Arusha, Mwanza, Dodoma, Zanzibar',
  hiddenFeaturedIds: '',
};

export const ADMIN_REVIEW_THERAPIST_ID = 'admin_review';
export const ADMIN_EMAIL = 'gabrielmshanga52@gmail.com';
