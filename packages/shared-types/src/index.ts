export type UserRole =
  | 'PATIENT'
  | 'INDEPENDENT_NURSE'
  | 'AGENCY_OWNER'
  | 'AGENCY_STAFF'
  | 'PLATFORM_ADMIN'
  | 'FINANCE_ADMIN'
  | 'AUDIT_ADMIN'
  | 'SECURITY_ADMIN';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING_VERIFICATION' | 'DEACTIVATED';

export type VerificationStatus = 'NOT_SUBMITTED' | 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED';

export type BookingStatus =
  | 'REQUESTED'
  | 'ACCEPTED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type ProviderType = 'INDEPENDENT_NURSE' | 'AGENCY';

export type PaymentStatus = 'PENDING' | 'AUTHORIZED' | 'CAPTURED' | 'REFUNDED' | 'FAILED';

export interface FieldError {
  field: string;
  location: 'body' | 'query' | 'path' | 'header';
  code: string;
  message: string;
}

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  code: string;
  requestId: string;
  traceId?: string;
  timestamp: string;
  errors?: FieldError[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface AuthUserDTO {
  id: string;
  username: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: AuthUserDTO;
}

export interface ServiceCategoryDTO {
  id: string;
  slug: string;
  name: string;
  description: string;
  basePriceInr: number;
  minPriceInr: number;
  maxPriceInr: number;
  isActive: boolean;
}

export interface MarketplaceProviderSummary {
  id: string;
  providerType: ProviderType;
  displayName: string;
  city: string;
  state: string;
  verificationStatus: VerificationStatus;
  licenseNumberMasked?: string;
  specialties: string[];
  yearsExperience: number;
  ratingAverage: number;
  reviewCount: number;
  startingRateInr: number;
  availabilityLabel: string;
  avatarUrl?: string;
}

export interface BookingTimelineEvent {
  status: BookingStatus;
  timestamp: string;
  actorRole: UserRole;
  note?: string;
}

export interface BookingDTO {
  id: string;
  bookingCode: string;
  patientId: string;
  providerType: ProviderType;
  nurseId?: string;
  agencyId?: string;
  assignedNurseId?: string;
  serviceCategoryId: string;
  serviceName: string;
  status: BookingStatus;
  scheduledStart: string;
  durationHours: number;
  city: string;
  addressSummary: string;
  careRecipientName: string;
  clinicalNotes?: string;
  serviceRateInr: number;
  platformFeeInr: number;
  totalAmountInr: number;
  paymentStatus: PaymentStatus;
  timeline: BookingTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface AuditEventDTO {
  id: string;
  eventId: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  correlationId: string;
  integrityHash: string;
  previousHash: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}
