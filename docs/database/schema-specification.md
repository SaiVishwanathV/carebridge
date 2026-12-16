# MongoDB / Mongoose Schema Specification

## 1. Global Schema Conventions

- **Timestamps**: All collections include `createdAt: Date` and `updatedAt: Date` managed by Mongoose `{ timestamps: true }` (except append-only `AuditEvents` and `Transactions` which use `createdAt` only).
- **Optimistic Concurrency**: Mutable transactional collections (`Bookings`, `Availability`, `Payments`, `Nurses`, `Agencies`, `PlatformSettings`) enable Mongoose `optimisticConcurrency: true` (`__v` version key).
- **Soft Delete**: Core domain collections use `deletedAt: Date | null` (default `null`) and `isActive: Boolean` (default `true`). Queries filter `deletedAt: null` by default.
- **Currency**: Monetary amounts are stored as **integers in smallest currency unit (paise for INR)** (`Number` / `Int32`, e.g., `150000` = ₹1,500.00) alongside `currency: "INR"` to prevent floating-point rounding errors.
- **Geospatial**: Coordinates use GeoJSON `Point` format: `{ type: "Point", coordinates: [longitude, latitude] }`.

---

## 2. Identity, Authentication & Security Collections

### 2.1 `Users`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `username` | `String` | Yes | — | Lowercase, trimmed, `3..32` chars, regex `/^[a-z0-9._-]+$/`, **Unique** (partial: `deletedAt: null`) |
| `email` | `String` | Yes | — | Lowercase, trimmed, RFC-5322 email regex, **Unique** (partial: `deletedAt: null`) |
| `phone` | `String` | No | `null` | E.164 format (e.g. `+919876543210`), **Unique sparse** |
| `fullName` | `String` | Yes | — | Trimmed, `2..100` chars |
| `passwordHash` | `String` | No | `null` | Argon2id hash string (`$argon2id$v=19$m=65536,t=3,p=4$...`); `null` for OAuth-only accounts; `select: false` |
| `roles` | `[String]` | Yes | `["PATIENT"]` | Enum: `PATIENT`, `INDEPENDENT_NURSE`, `AGENCY_ADMIN`, `AGENCY_COORDINATOR`, `AGENCY_NURSE`, `PLATFORM_ADMIN`, `SUPER_ADMIN` |
| `status` | `String` | Yes | `"PENDING_VERIFICATION"` | Enum: `PENDING_VERIFICATION`, `ACTIVE`, `SUSPENDED`, `LOCKED`, `DEACTIVATED` |
| `emailVerifiedAt` | `Date` | No | `null` | Set upon email verification |
| `phoneVerifiedAt` | `Date` | No | `null` | Set upon OTP verification |
| `avatarDocumentId` | `ObjectId` | No | `null` | Ref: `Documents` |
| `preferredLanguage` | `String` | No | `"en"` | Enum: `en`, `hi`, `ta`, `te`, `kn`, `mr`, `bn` |
| `failedLoginAttempts` | `Number` | Yes | `0` | Min `0`, `select: false` |
| `lockedUntil` | `Date` | No | `null` | Temporary lockout timestamp after brute-force threshold |
| `passwordChangedAt` | `Date` | No | `null` | Used to invalidate older tokens |
| `lastLoginAt` | `Date` | No | `null` | Updated on successful auth |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp; PII scrubbed 90 days after |

### 2.2 `UserIdentities`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | Yes | — | Ref: `Users` |
| `provider` | `String` | Yes | — | Enum: `GOOGLE`, `APPLE`, `OIDC_CUSTOM` |
| `providerSubjectId` | `String` | Yes | — | Stable OIDC `sub` claim; **Unique compound** `(provider, providerSubjectId)` |
| `providerEmail` | `String` | No | `null` | Lowercase email from ID token (may be Apple `@privaterelay.appleid.com`) |
| `isPrivateRelayEmail` | `Boolean` | Yes | `false` | True for Apple private relay addresses |
| `emailVerifiedByProvider` | `Boolean` | Yes | `false` | From OIDC `email_verified` claim |
| `linkedAt` | `Date` | Yes | `Date.now` | Timestamp of explicit account linking |
| `lastUsedAt` | `Date` | No | `null` | Updated on OAuth sign-in |

### 2.3 `Sessions`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | Yes | — | Ref: `Users` |
| `authMethod` | `String` | Yes | — | Enum: `PASSWORD`, `GOOGLE`, `APPLE` |
| `ipAddressHash` | `String` | Yes | — | HMAC-SHA256 of client IP |
| `userAgent` | `String` | No | `null` | Max `512` chars |
| `deviceLabel` | `String` | No | `null` | Parsed browser/OS summary |
| `isRevoked` | `Boolean` | Yes | `false` | True on logout, password reset, or reuse detection |
| `revokedReason` | `String` | No | `null` | Enum: `USER_LOGOUT`, `TOKEN_REUSE`, `PASSWORD_CHANGE`, `ADMIN_REVOKE`, `EXPIRED` |
| `lastActivityAt` | `Date` | Yes | `Date.now` | Updated on refresh |
| `expiresAt` | `Date` | Yes | — | **TTL Index**: `expireAfterSeconds: 2592000` (30d post-expiry) |

### 2.4 `RefreshTokens`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | Yes | — | Ref: `Users` |
| `sessionId` | `ObjectId` | Yes | — | Ref: `Sessions` |
| `familyId` | `String` | Yes | — | UUID v4 identifying rotation chain |
| `tokenHash` | `String` | Yes | — | SHA-256 hex (`64` chars), **Unique** |
| `replacedByTokenId` | `ObjectId` | No | `null` | Ref: `RefreshTokens` (set on rotation) |
| `revokedAt` | `Date` | No | `null` | Set when rotated or revoked |
| `expiresAt` | `Date` | Yes | — | **TTL Index**: `expireAfterSeconds: 0` (expires at `expiresAt`) |

### 2.5 `LoginSecurityEvents`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | No | `null` | Ref: `Users` (`null` if unknown identifier) |
| `identifierHash` | `String` | No | `null` | SHA-256 of attempted email/username (prevents enumeration) |
| `eventType` | `String` | Yes | — | Enum: `LOGIN_SUCCESS`, `LOGIN_FAILED`, `ACCOUNT_LOCKED`, `RATE_LIMITED`, `TOKEN_REUSE_DETECTED`, `PASSWORD_RESET_REQUESTED`, `PASSWORD_CHANGED`, `OAUTH_LINKED`, `OAUTH_UNLINKED` |
| `ipAddressHash` | `String` | Yes | — | HMAC-SHA256 of IP |
| `userAgent` | `String` | No | `null` | Max `512` chars |
| `metadata` | `Mixed` | No | `{}` | Non-secret diagnostic context |
| `createdAt` | `Date` | Yes | `Date.now` | **TTL Index**: `expireAfterSeconds: 15552000` (180 days) |

---

## 3. Patient & Address Collections

### 3.1 `PatientProfiles`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | Yes | — | Ref: `Users`, **Unique** |
| `dateOfBirth` | `Date` | No | `null` | Must be in the past |
| `gender` | `String` | No | `null` | Enum: `MALE`, `FEMALE`, `OTHER`, `PREFER_NOT_TO_SAY` |
| `bloodGroup` | `String` | No | `null` | Enum: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, `UNKNOWN` |
| `allergies` | `[String]` | No | `[]` | Max 30 items, each `<= 100` chars |
| `chronicConditions` | `[String]` | No | `[]` | Max 30 items, each `<= 100` chars |
| `mobilityLevel` | `String` | No | `"INDEPENDENT"` | Enum: `INDEPENDENT`, `ASSISTED`, `WHEELCHAIR`, `BEDRIDDEN` |
| `emergencyContact` | `Object` | No | `null` | `{ name: String, relationship: String, phone: String }` |
| `defaultAddressId` | `ObjectId` | No | `null` | Ref: `Addresses` |
| `medicalConsentAcceptedAt` | `Date` | No | `null` | Explicit consent for PHI processing |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp |

### 3.2 `FamilyMembers`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `patientProfileId` | `ObjectId` | Yes | — | Ref: `PatientProfiles` |
| `fullName` | `String` | Yes | — | `2..100` chars |
| `relationship` | `String` | Yes | — | Enum: `PARENT`, `SPOUSE`, `CHILD`, `SIBLING`, `GRANDPARENT`, `OTHER` |
| `dateOfBirth` | `Date` | No | `null` | Must be in the past |
| `gender` | `String` | No | `null` | Enum: `MALE`, `FEMALE`, `OTHER`, `PREFER_NOT_TO_SAY` |
| `bloodGroup` | `String` | No | `null` | Same enum as `PatientProfiles` |
| `allergies` | `[String]` | No | `[]` | Max 30 items |
| `medicalNotes` | `String` | No | `null` | Max `2000` chars |
| `mobilityLevel` | `String` | No | `"INDEPENDENT"` | Enum: `INDEPENDENT`, `ASSISTED`, `WHEELCHAIR`, `BEDRIDDEN` |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp |

### 3.3 `Addresses`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `ownerUserId` | `ObjectId` | Yes | — | Ref: `Users` |
| `label` | `String` | Yes | `"HOME"` | Enum: `HOME`, `WORK`, `PARENTS`, `CLINIC`, `OTHER` |
| `line1` | `String` | Yes | — | `3..200` chars |
| `line2` | `String` | No | `null` | Max `200` chars |
| `landmark` | `String` | No | `null` | Max `150` chars |
| `city` | `String` | Yes | — | `2..100` chars |
| `state` | `String` | Yes | — | `2..100` chars |
| `postalCode` | `String` | Yes | — | Indian PIN code `/^[1-9][0-9]{5}$/` |
| `country` | `String` | Yes | `"IN"` | ISO 3166-1 alpha-2 |
| `location` | `GeoJSON Point` | Yes | — | `{ type: "Point", coordinates: [lng, lat] }`, **2dsphere Index** |
| `isDefault` | `Boolean` | Yes | `false` | Only one default per `ownerUserId` (enforced in service) |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp |

---

## 4. Provider Collections (Nurses, Agencies, Availability)

### 4.1 `Nurses`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | Yes | — | Ref: `Users`, **Unique** |
| `providerType` | `String` | Yes | — | Enum: `INDEPENDENT_NURSE`, `AGENCY_NURSE` |
| `agencyId` | `ObjectId` | No | `null` | Ref: `Agencies` (required if `providerType === "AGENCY_NURSE"`) |
| `registrationNumber` | `String` | Yes | — | Nursing council reg no. (INC/State Council), **Unique** |
| `registrationCouncil` | `String` | Yes | — | e.g., `"INC"`, `"KNC"`, `"MMC"`, `"TNNMC"` |
| `registrationExpiresAt` | `Date` | No | `null` | Expiry check for active practice eligibility |
| `qualifications` | `[String]` | Yes | — | Enum items: `ANM`, `GNM`, `BSC_NURSING`, `MSC_NURSING`, `ICU_CERTIFIED`, `WOUND_CARE_CERT`, `PALLIATIVE_CERT`, `GERIATRIC_CERT`, `PEDIATRIC_CERT` |
| `specializations` | `[ObjectId]` | Yes | `[]` | Refs: `ServiceCategories` |
| `yearsOfExperience` | `Number` | Yes | `0` | Min `0`, Max `60` |
| `languagesSpoken` | `[String]` | Yes | `["en"]` | ISO language codes |
| `bio` | `String` | No | `null` | Max `1500` chars |
| `hourlyRatePaise` | `Number` | Yes | — | Integer `>= 10000` (₹100+) |
| `visitRatePaise` | `Number` | No | `null` | Integer `>= 10000` |
| `serviceRadiusKm` | `Number` | Yes | `10` | `1..100` km |
| `serviceAreaCenter` | `GeoJSON Point` | Yes | — | `{ type: "Point", coordinates: [lng, lat] }`, **2dsphere Index** |
| `city` | `String` | Yes | — | Indexed for city fallback search |
| `verificationStatus` | `String` | Yes | `"UNVERIFIED"` | Enum: `UNVERIFIED`, `PENDING_REVIEW`, `VERIFIED`, `REJECTED`, `SUSPENDED` |
| `isAcceptingBookings` | `Boolean` | Yes | `false` | Can only be `true` when `verificationStatus === "VERIFIED"` |
| `ratingAverage` | `Number` | Yes | `0` | `0..5` |
| `ratingCount` | `Number` | Yes | `0` | `>= 0` |
| `completedBookingsCount` | `Number` | Yes | `0` | `>= 0` |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp |

### 4.2 `Agencies`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `legalName` | `String` | Yes | — | `2..150` chars |
| `displayName` | `String` | Yes | — | `2..150` chars |
| `slug` | `String` | Yes | — | Lowercase URL slug, **Unique** |
| `registrationNumber` | `String` | Yes | — | Clinical establishment / company reg no., **Unique** |
| `gstin` | `String` | No | `null` | 15-char Indian GSTIN regex |
| `contactEmail` | `String` | Yes | — | Valid email |
| `contactPhone` | `String` | Yes | — | E.164 format |
| `addressId` | `ObjectId` | Yes | — | Ref: `Addresses` |
| `location` | `GeoJSON Point` | Yes | — | **2dsphere Index** |
| `serviceCities` | `[String]` | Yes | `[]` | Cities covered |
| `supportedCategoryIds` | `[ObjectId]` | Yes | `[]` | Refs: `ServiceCategories` |
| `verificationStatus` | `String` | Yes | `"UNVERIFIED"` | Enum: `UNVERIFIED`, `PENDING_REVIEW`, `VERIFIED`, `REJECTED`, `SUSPENDED` |
| `commissionRateBps` | `Number` | Yes | `1500` | Basis points (`1500` = 15.00%), `0..5000` |
| `ratingAverage` | `Number` | Yes | `0` | `0..5` |
| `ratingCount` | `Number` | Yes | `0` | `>= 0` |
| `isActive` | `Boolean` | Yes | `true` | Admin activation flag |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp |

### 4.3 `AgencyStaff`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `agencyId` | `ObjectId` | Yes | — | Ref: `Agencies` |
| `userId` | `ObjectId` | Yes | — | Ref: `Users` |
| `staffRole` | `String` | Yes | — | Enum: `AGENCY_ADMIN`, `AGENCY_COORDINATOR`, `AGENCY_NURSE` |
| `status` | `String` | Yes | `"ACTIVE"` | Enum: `INVITED`, `ACTIVE`, `SUSPENDED`, `REMOVED` |
| `joinedAt` | `Date` | Yes | `Date.now` | — |
| `leftAt` | `Date` | No | `null` | Set on removal |
| **Unique Constraint** | — | — | — | Compound unique `(agencyId, userId)` where `status != "REMOVED"` |

### 4.4 `Availability`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `nurseId` | `ObjectId` | Yes | — | Ref: `Nurses` |
| `agencyId` | `ObjectId` | No | `null` | Ref: `Agencies` (if agency-managed) |
| `startAt` | `Date` | Yes | — | UTC timestamp |
| `endAt` | `Date` | Yes | — | UTC timestamp (`endAt > startAt`) |
| `status` | `String` | Yes | `"AVAILABLE"` | Enum: `AVAILABLE`, `BOOKED`, `BLOCKED`, `COMPLETED` |
| `bookingId` | `ObjectId` | No | `null` | Ref: `Bookings` (set when `status === "BOOKED"`) |
| `recurrenceRule` | `String` | No | `null` | Optional iCal RRULE string for template slots |

---

## 5. Service Catalog Collections

### 5.1 `ServiceCategories`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `code` | `String` | Yes | — | Uppercase enum/code (e.g., `GENERAL_NURSING`), **Unique** |
| `slug` | `String` | Yes | — | Lowercase slug, **Unique** |
| `name` | `String` | Yes | — | `2..100` chars |
| `description` | `String` | Yes | — | Max `1000` chars |
| `displayOrder` | `Number` | Yes | `0` | Integer sort order |
| `requiresVerifiedNurse` | `Boolean` | Yes | `true` | Always `true` for clinical categories |
| `isActive` | `Boolean` | Yes | `true` | Soft deactivation flag |

### 5.2 `Services`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `categoryId` | `ObjectId` | Yes | — | Ref: `ServiceCategories` |
| `code` | `String` | Yes | — | e.g., `WOUND_DRESSING_BASIC`, **Unique** |
| `slug` | `String` | Yes | — | **Unique** |
| `name` | `String` | Yes | — | `3..150` chars |
| `description` | `String` | Yes | — | Max `2000` chars |
| `requiredQualifications` | `[String]` | Yes | — | Same qualification enum as `Nurses.qualifications` |
| `eligibleProviderTypes` | `[String]` | Yes | — | Subset of `["INDEPENDENT_NURSE", "AGENCY"]` |
| `defaultDurationMinutes` | `Number` | Yes | `60` | `15..1440` |
| `pricingModel` | `String` | Yes | — | Enum: `FIXED_VISIT`, `HOURLY`, `DAILY_SHIFT`, `MONTHLY_PACKAGE` |
| `basePricePaise` | `Number` | Yes | — | Integer `>= 0` |
| `requiredPatientInfo` | `[String]` | No | `[]` | e.g., `["prescription", "wound_location", "vitals_baseline"]` |
| `restrictions` | `[String]` | No | `[]` | e.g., `["NOT_FOR_ACUTE_EMERGENCY", "REQUIRES_DOCTOR_ORDER"]` |
| `professionalScope` | `String` | Yes | — | Explicit clinical scope & boundaries |
| `isActive` | `Boolean` | Yes | `true` | Soft deactivation |

---

## 6. Booking & Fulfillment Collections

### 6.1 `Bookings`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `bookingNumber` | `String` | Yes | — | Human-readable `BK-YYYYMMDD-XXXXXX`, **Unique** |
| `patientProfileId` | `ObjectId` | Yes | — | Ref: `PatientProfiles` |
| `familyMemberId` | `ObjectId` | No | `null` | Ref: `FamilyMembers` (if booked for dependent) |
| `serviceId` | `ObjectId` | Yes | — | Ref: `Services` |
| `serviceSnapshot` | `Object` | Yes | — | `{ code, name, pricingModel, basePricePaise, durationMinutes }` |
| `providerType` | `String` | Yes | — | Enum: `INDEPENDENT_NURSE`, `AGENCY` |
| `nurseId` | `ObjectId` | No | `null` | Ref: `Nurses` (set directly for independent, or upon agency assignment) |
| `agencyId` | `ObjectId` | No | `null` | Ref: `Agencies` (set for agency bookings) |
| `status` | `String` | Yes | `"PENDING"` | Enum: `PENDING`, `ACCEPTED`, `REJECTED`, `PAYMENT_PENDING`, `CONFIRMED`, `ASSIGNED`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`, `DISPUTED`, `REFUND_PENDING`, `REFUNDED` |
| `scheduledStartAt` | `Date` | Yes | — | UTC timestamp |
| `scheduledEndAt` | `Date` | Yes | — | UTC timestamp (`> scheduledStartAt`) |
| `actualStartAt` | `Date` | No | `null` | Check-in timestamp |
| `actualEndAt` | `Date` | No | `null` | Completion timestamp |
| `serviceAddressId` | `ObjectId` | Yes | — | Ref: `Addresses` |
| `serviceAddressSnapshot` | `Object` | Yes | — | `{ line1, line2, city, state, postalCode, location }` |
| `clinicalIntakeNotes` | `String` | No | `null` | Max `2000` chars (PHI — restricted access) |
| `attachmentDocumentIds` | `[ObjectId]` | No | `[]` | Refs: `Documents` |
| `pricing` | `Object` | Yes | — | `{ subtotalPaise, platformFeePaise, taxPaise, discountPaise, totalPaise, currency: "INR" }` |
| `cancellationReason` | `String` | No | `null` | Max `500` chars |
| `cancelledByRole` | `String` | No | `null` | Enum: `PATIENT`, `NURSE`, `AGENCY`, `ADMIN`, `SYSTEM` |
| `cancelledAt` | `Date` | No | `null` | — |
| `idempotencyKey` | `String` | Yes | — | **Unique** |

### 6.2 `BookingAssignments`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `bookingId` | `ObjectId` | Yes | — | Ref: `Bookings` |
| `nurseId` | `ObjectId` | Yes | — | Ref: `Nurses` |
| `agencyId` | `ObjectId` | No | `null` | Ref: `Agencies` |
| `assignedByUserId` | `ObjectId` | Yes | — | Ref: `Users` |
| `isActive` | `Boolean` | Yes | `true` | **Unique partial index** `(bookingId)` where `isActive: true` |
| `assignedAt` | `Date` | Yes | `Date.now` | — |
| `unassignedAt` | `Date` | No | `null` | Set on reassignment |
| `unassignedReason` | `String` | No | `null` | Max `300` chars |

### 6.3 `Reviews`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `bookingId` | `ObjectId` | Yes | — | Ref: `Bookings`, **Unique** (only 1 review per `COMPLETED` booking) |
| `patientProfileId` | `ObjectId` | Yes | — | Ref: `PatientProfiles` |
| `nurseId` | `ObjectId` | No | `null` | Ref: `Nurses` |
| `agencyId` | `ObjectId` | No | `null` | Ref: `Agencies` |
| `rating` | `Number` | Yes | — | Integer `1..5` |
| `comment` | `String` | No | `null` | Max `1500` chars |
| `providerReply` | `String` | No | `null` | Max `1000` chars |
| `providerRepliedAt` | `Date` | No | `null` | — |
| `moderationStatus` | `String` | Yes | `"PUBLISHED"` | Enum: `PUBLISHED`, `FLAGGED`, `HIDDEN` |

---

## 7. Financial Collections

### 7.1 `Payments`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `bookingId` | `ObjectId` | Yes | — | Ref: `Bookings` |
| `payerUserId` | `ObjectId` | Yes | — | Ref: `Users` |
| `gateway` | `String` | Yes | — | Enum: `RAZORPAY`, `STRIPE`, `MANUAL_DEMO` |
| `gatewayOrderId` | `String` | No | `null` | **Unique sparse** |
| `gatewayPaymentId` | `String` | No | `null` | **Unique sparse** |
| `amountPaise` | `Number` | Yes | — | Integer `> 0` |
| `currency` | `String` | Yes | `"INR"` | ISO 4217 |
| `status` | `String` | Yes | `"INITIATED"` | Enum: `INITIATED`, `AUTHORIZED`, `CAPTURED`, `FAILED`, `PARTIALLY_REFUNDED`, `REFUNDED` |
| `refundedAmountPaise` | `Number` | Yes | `0` | `<= amountPaise` |
| `idempotencyKey` | `String` | Yes | — | **Unique** |
| `capturedAt` | `Date` | No | `null` | — |
| `failureReason` | `String` | No | `null` | Gateway error code/message |

### 7.2 `Transactions`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `transactionNumber` | `String` | Yes | — | `TXN-YYYYMMDD-XXXXXX`, **Unique** |
| `bookingId` | `ObjectId` | No | `null` | Ref: `Bookings` |
| `paymentId` | `ObjectId` | No | `null` | Ref: `Payments` |
| `refundId` | `ObjectId` | No | `null` | Ref: `Refunds` |
| `payoutId` | `ObjectId` | No | `null` | Ref: `Payouts` |
| `type` | `String` | Yes | — | Enum: `PATIENT_CHARGE`, `PLATFORM_COMMISSION`, `PROVIDER_EARNING`, `REFUND_DEBIT`, `PAYOUT_SETTLEMENT`, `ADJUSTMENT` |
| `direction` | `String` | Yes | — | Enum: `CREDIT`, `DEBIT` |
| `accountOwnerType` | `String` | Yes | — | Enum: `PLATFORM`, `NURSE`, `AGENCY`, `PATIENT` |
| `accountOwnerId` | `ObjectId` | No | `null` | Ref: `Nurses` / `Agencies` / `Users` |
| `amountPaise` | `Number` | Yes | — | Integer `> 0` |
| `currency` | `String` | Yes | `"INR"` | ISO 4217 |
| `isSettled` | `Boolean` | Yes | `false` | True once included in a `Payouts` batch |
| `idempotencyKey` | `String` | Yes | — | **Unique** |
| `createdAt` | `Date` | Yes | `Date.now` | Append-only (never updated/deleted) |

### 7.3 `Refunds`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `bookingId` | `ObjectId` | Yes | — | Ref: `Bookings` |
| `paymentId` | `ObjectId` | Yes | — | Ref: `Payments` |
| `requestedByUserId` | `ObjectId` | Yes | — | Ref: `Users` |
| `approvedByUserId` | `ObjectId` | No | `null` | Ref: `Users` (Admin) |
| `amountPaise` | `Number` | Yes | — | Integer `> 0` |
| `reason` | `String` | Yes | — | Max `500` chars |
| `status` | `String` | Yes | `"REQUESTED"` | Enum: `REQUESTED`, `APPROVED`, `PROCESSING`, `COMPLETED`, `REJECTED`, `FAILED` |
| `gatewayRefundId` | `String` | No | `null` | **Unique sparse** |
| `idempotencyKey` | `String` | Yes | — | **Unique** |
| `processedAt` | `Date` | No | `null` | — |

### 7.4 `Payouts`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `payoutNumber` | `String` | Yes | — | `PAY-YYYYMMDD-XXXXXX`, **Unique** |
| `recipientType` | `String` | Yes | — | Enum: `INDEPENDENT_NURSE`, `AGENCY` |
| `recipientId` | `ObjectId` | Yes | — | Ref: `Nurses` or `Agencies` |
| `grossAmountPaise` | `Number` | Yes | — | Integer `> 0` |
| `commissionDeductedPaise` | `Number` | Yes | `0` | Integer `>= 0` |
| `tdsDeductedPaise` | `Number` | Yes | `0` | Integer `>= 0` |
| `netAmountPaise` | `Number` | Yes | — | `gross - commission - tds > 0` |
| `status` | `String` | Yes | `"PENDING"` | Enum: `PENDING`, `PROCESSING`, `PAID`, `FAILED` |
| `bankAccountLast4` | `String` | No | `null` | Masked 4 digits |
| `utrReference` | `String` | No | `null` | Bank transfer reference |
| `initiatedByUserId` | `ObjectId` | Yes | — | Ref: `Users` (Admin) |
| `paidAt` | `Date` | No | `null` | — |
| `idempotencyKey` | `String` | Yes | — | **Unique** |

---

## 8. Verification, Documents, Disputes & Governance Collections

### 8.1 `Documents`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `ownerUserId` | `ObjectId` | Yes | — | Ref: `Users` |
| `entityType` | `String` | Yes | — | Enum: `NURSE`, `AGENCY`, `BOOKING`, `PATIENT`, `INVOICE`, `AUDIT_ARCHIVE` |
| `entityId` | `ObjectId` | Yes | — | Target entity `_id` |
| `category` | `String` | Yes | — | Enum: `GOVERNMENT_ID`, `NURSING_LICENSE`, `DEGREE_CERT`, `AGENCY_REG`, `PROFILE_PHOTO`, `PRESCRIPTION`, `CLINICAL_REPORT`, `INVOICE_PDF`, `AUDIT_EXPORT` |
| `bucket` | `String` | Yes | — | RustFS private bucket name |
| `objectKey` | `String` | Yes | — | UUID-prefixed safe key (no user-supplied path), **Unique** |
| `originalFileName` | `String` | Yes | — | Sanitized filename, max `255` chars |
| `mimeType` | `String` | Yes | — | Allowlisted (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`) |
| `sizeBytes` | `Number` | Yes | — | `1..10485760` (10 MB max) |
| `sha256Checksum` | `String` | Yes | — | Integrity checksum |
| `scanStatus` | `String` | Yes | `"PENDING"` | Enum: `PENDING`, `CLEAN`, `QUARANTINED`, `SCAN_SKIPPED` |
| `verificationStatus` | `String` | Yes | `"PENDING"` | Enum: `PENDING`, `VERIFIED`, `REJECTED` |
| `deletedAt` | `Date` | No | `null` | Soft-delete timestamp |

### 8.2 `VerificationRecords`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `subjectType` | `String` | Yes | — | Enum: `NURSE`, `AGENCY` |
| `subjectId` | `ObjectId` | Yes | — | Ref: `Nurses` or `Agencies` |
| `documentIds` | `[ObjectId]` | Yes | — | Refs: `Documents` |
| `status` | `String` | Yes | `"SUBMITTED"` | Enum: `SUBMITTED`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `EXPIRED` |
| `reviewerUserId` | `ObjectId` | No | `null` | Ref: `Users` (Admin) |
| `checklist` | `Object` | No | `{}` | `{ identityVerified: Boolean, licenseVerified: Boolean, backgroundCheck: Boolean }` |
| `rejectionReason` | `String` | No | `null` | Max `1000` chars |
| `reviewedAt` | `Date` | No | `null` | — |
| `validUntil` | `Date` | No | `null` | Re-verification due date |

### 8.3 `Complaints`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `ticketNumber` | `String` | Yes | — | `CMP-YYYYMMDD-XXXXXX`, **Unique** |
| `bookingId` | `ObjectId` | No | `null` | Ref: `Bookings` |
| `reporterUserId` | `ObjectId` | Yes | — | Ref: `Users` |
| `againstUserId` | `ObjectId` | No | `null` | Ref: `Users` |
| `category` | `String` | Yes | — | Enum: `NO_SHOW`, `LATE_ARRIVAL`, `MISCONDUCT`, `CLINICAL_CONCERN`, `BILLING_DISPUTE`, `SAFETY_INCIDENT`, `OTHER` |
| `severity` | `String` | Yes | `"MEDIUM"` | Enum: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `description` | `String` | Yes | — | `10..3000` chars |
| `status` | `String` | Yes | `"OPEN"` | Enum: `OPEN`, `UNDER_INVESTIGATION`, `RESOLVED`, `DISMISSED`, `ESCALATED` |
| `assignedAdminId` | `ObjectId` | No | `null` | Ref: `Users` |
| `resolutionNotes` | `String` | No | `null` | Max `2000` chars |
| `resolvedAt` | `Date` | No | `null` | — |

### 8.4 `Notifications`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `userId` | `ObjectId` | Yes | — | Ref: `Users` |
| `channel` | `String` | Yes | — | Enum: `IN_APP`, `EMAIL`, `SMS`, `PUSH` |
| `type` | `String` | Yes | — | e.g., `BOOKING_CONFIRMED`, `NURSE_ASSIGNED`, `PAYMENT_CAPTURED`, `VERIFICATION_APPROVED` |
| `title` | `String` | Yes | — | Max `150` chars |
| `body` | `String` | Yes | — | Max `500` chars (no raw PHI) |
| `resourceType` | `String` | No | `null` | e.g., `BOOKING`, `PAYMENT` |
| `resourceId` | `ObjectId` | No | `null` | Deep-link target |
| `deliveryStatus` | `String` | Yes | `"PENDING"` | Enum: `PENDING`, `SENT`, `FAILED`, `READ` |
| `readAt` | `Date` | No | `null` | — |
| `expiresAt` | `Date` | Yes | — | **TTL Index**: `expireAfterSeconds: 0` (90d read / 180d unread) |

### 8.5 `AuditEvents`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `eventId` | `String` | Yes | — | UUID v4, **Unique** |
| `eventType` | `String` | Yes | — | e.g., `BOOKING.CREATED`, `NURSE.VERIFIED`, `PAYMENT.CAPTURED`, `PHI.ACCESSED` |
| `actorId` | `ObjectId` | No | `null` | Ref: `Users` (`null` for `SYSTEM`) |
| `actorRole` | `String` | Yes | — | Role at time of action |
| `organizationId` | `ObjectId` | No | `null` | Ref: `Agencies` if org-scoped |
| `action` | `String` | Yes | — | Enum: `CREATE`, `READ`, `UPDATE`, `DELETE`, `VERIFY`, `APPROVE`, `REJECT`, `LOGIN`, `REVOKE` |
| `resourceType` | `String` | Yes | — | Collection/domain name |
| `resourceId` | `String` | Yes | — | Target ID string |
| `outcome` | `String` | Yes | — | Enum: `SUCCESS`, `DENIED`, `FAILED` |
| `requestId` | `String` | Yes | — | Correlation request ID |
| `traceId` | `String` | No | `null` | Distributed trace ID |
| `sourceContext` | `Object` | Yes | — | `{ ipHash, userAgent, serviceName }` |
| `changeMetadata` | `Object` | No | `{}` | Minimal before/after diff (no raw PHI/secrets) |
| `reason` | `String` | No | `null` | Justification for admin/override actions |
| `previousEventHash` | `String` | No | `null` | SHA-256 of previous audit event |
| `eventHash` | `String` | Yes | — | SHA-256 of canonical event payload + `previousEventHash` |
| `createdAt` | `Date` | Yes | `Date.now` | Append-only |

### 8.6 `PlatformSettings`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `key` | `String` | Yes | — | e.g., `DEFAULT_COMMISSION_BPS`, `CANCELLATION_POLICY`, `EMERGENCY_DISCLAIMER`, **Unique** |
| `value` | `Mixed` | Yes | — | Typed JSON value |
| `description` | `String` | Yes | — | Admin documentation |
| `isPublic` | `Boolean` | Yes | `false` | Safe for public config endpoint & Redis cache |
| `version` | `Number` | Yes | `1` | Incremented on each update |
| `updatedByUserId` | `ObjectId` | Yes | — | Ref: `Users` |

### 8.7 `CacheOutboxEvents`
| Field | Type | Req | Default | Validation / Constraints |
| :--- | :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Yes | Auto | Primary key |
| `aggregateType` | `String` | Yes | — | Enum: `SERVICE_CATEGORY`, `SERVICE`, `NURSE_PUBLIC`, `AGENCY_PUBLIC`, `PLATFORM_SETTINGS` |
| `aggregateId` | `String` | Yes | — | Target entity ID |
| `operation` | `String` | Yes | — | Enum: `UPSERT`, `INVALIDATE` |
| `cacheKeys` | `[String]` | Yes | — | Redis keys to update/delete |
| `payload` | `Mixed` | No | `null` | Pre-serialized DTO for write-through |
| `status` | `String` | Yes | `"PENDING"` | Enum: `PENDING`, `PROCESSED`, `FAILED`, `DEAD_LETTER` |
| `attempts` | `Number` | Yes | `0` | Retry counter |
| `lastError` | `String` | No | `null` | Last Redis error message |
| `processedAt` | `Date` | No | `null` | **TTL Index** (partial: `status: "PROCESSED"`): `expireAfterSeconds: 604800` (7d) |
