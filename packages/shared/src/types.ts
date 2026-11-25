import type {
  AiQueryName,
  ApplicationStatus,
  EnquiryStage,
  JobDepartment,
  PropertyStatus,
  PropertyType,
  VisitStatus,
} from './schemas';

export type Role = 'USER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  role: Role;
  tier: string | null;
  whatsappConsent: boolean;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface OtpRequestResponse {
  sent: true;
  isNewUser: boolean;
  expiresInSeconds: number;
}

/** Limited card shown to anonymous visitors. */
export interface PublicProperty {
  id: string;
  slug: string;
  title: string;
  type: PropertyType;
  status: PropertyStatus;
  location: string;
  priceMinLakh: number;
  priceMaxLakh: number;
  sizeMinSqft: number;
  sizeMaxSqft: number;
  reraNumber: string;
  coverImage: string | null;
  featured: boolean;
}

export interface Property extends PublicProperty {
  address: string;
  latitude: number | null;
  longitude: number | null;
  bhk: number;
  bathrooms: number;
  floor: string;
  facing: string;
  parking: number;
  amenities: string[];
  description: string;
  images: { id: string; url: string; sortOrder: number }[];
  published: boolean;
  viewCount: number;
  shortlisted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Enquiry {
  id: string;
  propertyId: string | null;
  property?: { id: string; title: string; location: string } | null;
  user?: { id: string; name: string; phone: string | null; email: string | null; city: string | null } | null;
  name: string;
  phone: string | null;
  email: string | null;
  message: string;
  source: string;
  stage: EnquiryStage;
  intentScore: number;
  assignedTo: string | null;
  createdAt: string;
}

export interface SiteVisit {
  id: string;
  propertyId: string;
  property?: { id: string; title: string; location: string };
  user?: { id: string; name: string; phone: string | null; email: string | null };
  date: string;
  timeSlot: string;
  chauffeur: boolean;
  notes: string | null;
  status: VisitStatus;
  createdAt: string;
}

export interface Job {
  id: string;
  title: string;
  department: JobDepartment;
  location: string;
  employmentType: string;
  experience: string;
  description: string;
  requirements: string[];
  open: boolean;
  createdAt: string;
  applicationCount?: number;
}

export interface JobApplication {
  id: string;
  jobId: string;
  job?: { id: string; title: string; location: string };
  fullName: string;
  email: string;
  phone: string;
  portfolioUrl: string | null;
  coverNote: string | null;
  resumeOriginalName: string;
  status: ApplicationStatus;
  createdAt: string;
}

export interface LoginRow {
  userId: string;
  name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  loginAt: string;
  method: string;
  whatsappConsent: boolean;
}

export interface AdminStats {
  loginsToday: number;
  signupsToday: number;
  totalProperties: number;
  publishedProperties: number;
  openEnquiries: number;
  visitsThisWeek: number;
  openJobs: number;
  dailyLogins: { date: string; count: number }[];
  topProperties: { id: string; title: string; location: string; views: number; enquiries: number }[];
  enquirySources: { source: string; count: number }[];
  recentActivity: { id: string; kind: string; title: string; detail: string; at: string }[];
}

export interface AiChatResponse {
  reply: string;
  query: AiQueryName | null;
  columns: string[];
  rows: Record<string, string | number | boolean | null>[];
  suggestions: string[];
}
