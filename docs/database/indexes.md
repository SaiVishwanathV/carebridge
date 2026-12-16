# MongoDB Index Strategy

## 1. Indexing Principles

- **ESR Rule (Equality, Sort, Range)**: Compound indexes place equality predicates first, sort fields second, and range predicates last.
- **Partial Unique Indexes**: Soft-deleted collections (`deletedAt: null`) and conditional uniqueness (`isActive: true`) use `partialFilterExpression` so deleted/historical records never block new active records.
- **Geospatial (`2dsphere`)**: Used on `Addresses.location`, `Nurses.serviceAreaCenter`, and `Agencies.location` for `$nearSphere` / `$geoWithin` proximity marketplace searches.
- **TTL Indexes**: Used on ephemeral/expiring collections (`Sessions`, `RefreshTokens`, `LoginSecurityEvents`, `Notifications`, `CacheOutboxEvents`) to bound storage growth automatically.

---

## 2. Collection-by-Collection Index Definitions

### Identity & Auth
1. **`Users`**
   - `{ email: 1 }` — `unique: true`, `partialFilterExpression: { deletedAt: null }` (login, registration uniqueness)
   - `{ username: 1 }` — `unique: true`, `partialFilterExpression: { deletedAt: null }` (username login)
   - `{ phone: 1 }` — `unique: true, sparse: true` (phone lookup)
   - `{ roles: 1, status: 1 }` — Admin user management filters

2. **`UserIdentities`**
   - `{ provider: 1, providerSubjectId: 1 }` — `unique: true` (OIDC callback resolution)
   - `{ userId: 1 }` — List linked providers for account settings

3. **`Sessions`**
   - `{ userId: 1, isRevoked: 1, lastActivityAt: -1 }` — Active sessions per user
   - `{ expiresAt: 1 }` — **TTL**: `expireAfterSeconds: 2592000` (30 days post-expiry)

4. **`RefreshTokens`**
   - `{ tokenHash: 1 }` — `unique: true` (refresh endpoint lookup)
   - `{ familyId: 1, revokedAt: 1 }` — Token reuse detection & family revocation
   - `{ expiresAt: 1 }` — **TTL**: `expireAfterSeconds: 0`

5. **`LoginSecurityEvents`**
   - `{ userId: 1, createdAt: -1 }` — User security history
   - `{ ipAddressHash: 1, eventType: 1, createdAt: -1 }` — Brute-force / credential-stuffing analysis
   - `{ createdAt: 1 }` — **TTL**: `expireAfterSeconds: 15552000` (180 days)

### Patient & Address
6. **`PatientProfiles`**
   - `{ userId: 1 }` — `unique: true`

7. **`FamilyMembers`**
   - `{ patientProfileId: 1, deletedAt: 1 }` — List dependents for patient

8. **`Addresses`**
   - `{ ownerUserId: 1, deletedAt: 1, isDefault: -1 }` — Fetch user's saved addresses
   - `{ location: "2dsphere" }` — Geospatial proximity matching

### Provider Domain
9. **`Nurses`**
   - `{ userId: 1 }` — `unique: true`
   - `{ registrationNumber: 1 }` — `unique: true`
   - `{ serviceAreaCenter: "2dsphere" }` — Geospatial marketplace search
   - `{ verificationStatus: 1, isAcceptingBookings: 1, specializations: 1, ratingAverage: -1 }` — Marketplace filtered browse
   - `{ agencyId: 1, verificationStatus: 1 }` — Agency nurse roster
   - `{ bio: "text", city: "text" }` — **Text Index** for keyword search

10. **`Agencies`**
    - `{ slug: 1 }` — `unique: true`
    - `{ registrationNumber: 1 }` — `unique: true`
    - `{ location: "2dsphere" }` — Geospatial agency search
    - `{ verificationStatus: 1, isActive: 1, serviceCities: 1, ratingAverage: -1 }` — Marketplace agency browse
    - `{ displayName: "text", serviceCities: "text" }` — **Text Index**

11. **`AgencyStaff`**
    - `{ agencyId: 1, userId: 1 }` — `unique: true`, `partialFilterExpression: { status: { $ne: "REMOVED" } }`
    - `{ userId: 1, status: 1 }` — Resolve user's agency memberships

12. **`Availability`**
    - `{ nurseId: 1, status: 1, startAt: 1, endAt: 1 }` — Slot availability & overlap detection
    - `{ bookingId: 1 }` — `sparse: true` (release slot on cancellation)

### Service Catalog
13. **`ServiceCategories`**
    - `{ code: 1 }` — `unique: true`
    - `{ slug: 1 }` — `unique: true`
    - `{ isActive: 1, displayOrder: 1 }` — Ordered public category list

14. **`Services`**
    - `{ code: 1 }` — `unique: true`
    - `{ slug: 1 }` — `unique: true`
    - `{ categoryId: 1, isActive: 1, basePricePaise: 1 }` — Category service listing
    - `{ name: "text", description: "text" }` — **Text Index** for service search

### Booking & Fulfillment
15. **`Bookings`**
    - `{ bookingNumber: 1 }` — `unique: true`
    - `{ idempotencyKey: 1 }` — `unique: true`
    - `{ patientProfileId: 1, status: 1, scheduledStartAt: -1 }` — Patient dashboard bookings
    - `{ nurseId: 1, status: 1, scheduledStartAt: 1 }` — Nurse upcoming/active schedule
    - `{ agencyId: 1, status: 1, scheduledStartAt: 1 }` — Agency dispatch queue
    - `{ status: 1, scheduledStartAt: 1 }` — Admin monitoring & auto-expiry jobs

16. **`BookingAssignments`**
    - `{ bookingId: 1 }` — `unique: true`, `partialFilterExpression: { isActive: true }` (enforces single active nurse per booking)
    - `{ nurseId: 1, isActive: 1, assignedAt: -1 }` — Nurse assignment history

17. **`Reviews`**
    - `{ bookingId: 1 }` — `unique: true` (enforces 1 review per completed booking)
    - `{ nurseId: 1, moderationStatus: 1, createdAt: -1 }` — Nurse public reviews
    - `{ agencyId: 1, moderationStatus: 1, createdAt: -1 }` — Agency public reviews

### Financial
18. **`Payments`**
    - `{ idempotencyKey: 1 }` — `unique: true`
    - `{ gatewayOrderId: 1 }` — `unique: true, sparse: true`
    - `{ gatewayPaymentId: 1 }` — `unique: true, sparse: true`
    - `{ bookingId: 1, status: 1 }` — Booking payment lookup

19. **`Transactions`**
    - `{ transactionNumber: 1 }` — `unique: true`
    - `{ idempotencyKey: 1 }` — `unique: true`
    - `{ accountOwnerType: 1, accountOwnerId: 1, isSettled: 1, createdAt: -1 }` — Provider earnings & payout batching
    - `{ bookingId: 1, createdAt: 1 }` — Booking financial audit

20. **`Refunds`**
    - `{ idempotencyKey: 1 }` — `unique: true`
    - `{ gatewayRefundId: 1 }` — `unique: true, sparse: true`
    - `{ bookingId: 1, status: 1 }` — Refund status lookup

21. **`Payouts`**
    - `{ payoutNumber: 1 }` — `unique: true`
    - `{ idempotencyKey: 1 }` — `unique: true`
    - `{ recipientType: 1, recipientId: 1, status: 1, createdAt: -1 }` — Provider payout history

### Verification, Documents, Disputes & Governance
22. **`Documents`**
    - `{ objectKey: 1 }` — `unique: true`
    - `{ entityType: 1, entityId: 1, deletedAt: 1 }` — Fetch attachments for nurse/agency/booking
    - `{ ownerUserId: 1, createdAt: -1 }` — User's uploaded documents

23. **`VerificationRecords`**
    - `{ subjectType: 1, subjectId: 1, createdAt: -1 }` — Provider verification history
    - `{ status: 1, createdAt: 1 }` — Admin verification review queue

24. **`Complaints`**
    - `{ ticketNumber: 1 }` — `unique: true`
    - `{ status: 1, severity: -1, createdAt: 1 }` — Admin triage queue
    - `{ bookingId: 1 }` — `sparse: true`

25. **`Notifications`**
    - `{ userId: 1, deliveryStatus: 1, createdAt: -1 }` — Unread notification bell & inbox
    - `{ expiresAt: 1 }` — **TTL**: `expireAfterSeconds: 0`

26. **`AuditEvents`**
    - `{ eventId: 1 }` — `unique: true`
    - `{ eventType: 1, createdAt: -1 }` — Audit dashboard event-type filter
    - `{ actorId: 1, createdAt: -1 }` — Actor activity trail
    - `{ resourceType: 1, resourceId: 1, createdAt: -1 }` — Resource change history

27. **`PlatformSettings`**
    - `{ key: 1 }` — `unique: true`
    - `{ isPublic: 1 }` — Public config projection

28. **`CacheOutboxEvents`**
    - `{ status: 1, createdAt: 1 }` — Cache worker polling queue
    - `{ processedAt: 1 }` — **TTL**: `expireAfterSeconds: 604800`, `partialFilterExpression: { status: "PROCESSED" }`
