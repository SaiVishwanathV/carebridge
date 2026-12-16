# Database Relationships, Referential Integrity & Transaction Boundaries

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    Users ||--o{ UserIdentities : "has linked"
    Users ||--o{ Sessions : "owns"
    Users ||--o{ RefreshTokens : "issued"
    Sessions ||--o{ RefreshTokens : "tracks family"
    Users ||--o{ LoginSecurityEvents : "triggers"
    Users ||--o| PatientProfiles : "has profile"
    Users ||--o| Nurses : "has profile"
    Users ||--o{ AgencyStaff : "member of"
    Users ||--o{ Addresses : "owns"
    Users ||--o{ Notifications : "receives"
    Users ||--o{ Documents : "uploads"

    PatientProfiles ||--o{ FamilyMembers : "manages"
    Agencies ||--o{ AgencyStaff : "employs"
    Agencies ||--o{ Nurses : "affiliates"
    Agencies ||--o{ VerificationRecords : "undergoes"
    Nurses ||--o{ VerificationRecords : "undergoes"
    Nurses ||--o{ Availability : "defines"

    ServiceCategories ||--o{ Services : "contains"

    PatientProfiles ||--o{ Bookings : "requests"
    FamilyMembers |o--o{ Bookings : "recipient"
    Services ||--o{ Bookings : "booked for"
    Nurses |o--o{ Bookings : "assigned"
    Agencies |o--o{ Bookings : "dispatches"

    Bookings ||--o{ BookingAssignments : "tracks"
    Nurses ||--o{ BookingAssignments : "assigned via"
    Bookings ||--o| Reviews : "receives"
    Bookings ||--o{ Payments : "paid via"
    Bookings ||--o{ Complaints : "subject of"

    Payments ||--o{ Transactions : "generates"
    Payments ||--o{ Refunds : "refunded by"
    Refunds ||--o{ Transactions : "generates"
    Payouts ||--o{ Transactions : "settles"
    Nurses |o--o{ Payouts : "receives"
    Agencies |o--o{ Payouts : "receives"

    VerificationRecords }o--o{ Documents : "references"
    Bookings }o--o{ Documents : "attaches"
```

---

## 2. Referential Integrity Strategy (MongoDB)

MongoDB **does not enforce foreign key constraints** at the database engine level. Referential integrity is enforced through **four deterministic application-layer mechanisms**:

1. **Service-Layer Existence & State Validation**:
   - Before inserting or updating any document with an `ObjectId` reference, the owning domain service verifies the target document exists, is not soft-deleted (`deletedAt: null`), and is in an eligible state (e.g., `Nurses.verificationStatus === "VERIFIED"` before booking assignment).
2. **Immutable Snapshots on Transactional Records**:
   - `Bookings` stores `serviceSnapshot` (name, duration, pricing model, base price) and `serviceAddressSnapshot` (formatted address, coordinates) at booking creation time so future edits to `Services` or `Addresses` never corrupt historical bookings.
   - `Transactions` stores immutable financial amounts, currency, and counterparty IDs.
3. **Restrictive Deletion (Soft-Delete & Tombstone Rules)**:
   - Hard deletes (`deleteOne`/`deleteMany`) are **prohibited** on core domain entities (`Users`, `PatientProfiles`, `Nurses`, `Agencies`, `Services`, `ServiceCategories`, `Bookings`, `Payments`, `Transactions`, `Refunds`, `Payouts`, `AuditEvents`).
   - `ServiceCategories` and `Services` can only be deactivated (`isActive: false`) if referenced by any `Bookings`.
   - `Users` deletion triggers **PII anonymization** after a 90-day grace period while preserving the `_id` for historical `Bookings`, `Transactions`, and `AuditEvents`.
4. **Orphan Prevention & Scheduled Integrity Checks**:
   - Child records (`UserIdentities`, `Sessions`, `RefreshTokens`, `FamilyMembers`, `Availability`) are cleaned up atomically inside transactions when a parent is deactivated, or via TTL indexes for ephemeral records.
   - A nightly integrity reconciliation job checks for dangling references and alerts Ops if any are found.

---

## 3. Multi-Document ACID Transaction Boundaries

MongoDB multi-document ACID transactions (requiring a **Replica Set** topology, configured in Docker Compose via `rs0`) are used **only** where atomicity across multiple collections is required for correctness.

| Transaction Flow | Collections Modified | Isolation / Lock Strategy | Rollback & Retry Behavior |
| :--- | :--- | :--- | :--- |
| **1. User Registration & Identity Linking** | `Users`, `UserIdentities`, (`PatientProfiles` or `Nurses` or `Agencies` + `AgencyStaff`), `AuditEvents` | Unique index on `Users.email`, `Users.username`, and `UserIdentities(provider, providerSubjectId)` | Full rollback on duplicate key or validation failure; retry on `TransientTransactionError` |
| **2. Refresh Token Rotation & Reuse Detection** | `RefreshTokens`, `Sessions`, (`LoginSecurityEvents` on reuse) | Atomic `findOneAndUpdate` on `RefreshTokens` checking `revokedAt: null` | If token already rotated (`replacedByTokenId != null`), transaction revokes entire `familyId` + `Sessions` record and logs security event |
| **3. Booking Creation & Slot Reservation** | `Bookings`, `Availability`, `AuditEvents` | Optimistic concurrency (`__v` version check) + atomic slot update `status: "AVAILABLE" -> "BOOKED"` on `Availability` | Prevents double-booking; if slot already taken, transaction aborts with `409 Conflict` |
| **4. Agency Nurse Assignment / Reassignment** | `Bookings`, `BookingAssignments`, `Availability`, `AuditEvents` | Deactivate prior active `BookingAssignments` (`isActive: false`), insert new active assignment, lock nurse `Availability` | Prevents duplicate active assignment (`unique` partial index on `BookingAssignments(bookingId)` where `isActive: true`) |
| **5. Payment Confirmation & Ledger Posting** | `Payments`, `Transactions` (charge + platform fee + provider payable), `Bookings`, `AuditEvents`, `CacheOutboxEvents` | Idempotency key unique index on `Payments.idempotencyKey` and `Transactions.idempotencyKey` | Prevents duplicate payment capture; if gateway webhook replays, returns existing `200` without mutating ledger |
| **6. Refund Initiation & Completion** | `Refunds`, `Payments`, `Transactions`, `Bookings`, `AuditEvents` | Guard against total refunded amount exceeding `Payments.amount` | Atomic rollback if refund amount exceeds remaining refundable balance |
| **7. Payout Settlement** | `Payouts`, `Transactions`, `AuditEvents` | Optimistic lock on provider settled balance; marks included `Transactions` as settled | Prevents double-payout of the same earning transactions |
| **8. Provider Verification Approval** | `VerificationRecords`, `Nurses` or `Agencies`, `Documents`, `AuditEvents`, `CacheOutboxEvents` | Ensures all mandatory documents are `VERIFIED` before flipping provider `verificationStatus: "VERIFIED"` | Outbox event queued in same transaction so Redis public profile cache updates reliably |

### Concurrency & Idempotency Rules
- **Idempotency Keys**: All payment, refund, payout, and booking-creation mutations require a client/gateway `idempotencyKey` backed by a unique index.
- **Retry Policy**: Only transient MongoDB errors (`TransientTransactionError`, `UnknownTransactionCommitResult`) are retried (up to 3 times with exponential backoff). Business-rule conflicts (`409`) abort immediately.
- **Redis Separation**: Redis is **never** included inside a MongoDB transaction. Instead, `CacheOutboxEvents` is written inside the MongoDB transaction, and the cache worker asynchronously updates/invalidates Redis.
