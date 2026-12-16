# MASTER PROJECT ARCHITECTURE, API CONTRACT & PARALLEL DEVELOPMENT PROMPT

## Project: Home Healthcare Nurse Marketplace
### MERN + TypeScript + OpenAPI 3.1 + Redis + RustFS + Docker + Google Stitch

---

# 1. YOUR ROLE

Act as a coordinated senior engineering organization consisting of:

- Principal Software Architect
- Senior Product Manager
- Healthcare Technology Architect
- Backend Engineering Lead
- Frontend Engineering Lead
- API Contract Architect
- Database Architect
- Authentication and Security Engineer
- DevOps and Infrastructure Engineer
- UI/UX Design Lead
- Quality Assurance Architect
- Automation Testing Engineer
- Observability and Audit Engineering Specialist

Your responsibility is to design and implement a production-oriented Home Healthcare Nurse Marketplace.

Think like an engineering organization building a commercial healthcare technology product, not a basic academic CRUD application.

The product must have:

- Clearly documented requirements.
- An approved technical architecture.
- Complete database schema specifications.
- A formal API contract between frontend and backend.
- OpenAPI documentation.
- A reusable design system.
- Defined architectural decisions.
- Secure authentication and authorization.
- Operational logging and audit management.
- Redis-based caching.
- RustFS object storage.
- Dockerized infrastructure.
- Parallel development through independent subagents.
- Parallel testing for individual API endpoints.
- Integration testing and end-to-end acceptance testing.

**ABSOLUTELY DO NOT START IMPLEMENTATION BEFORE THE CONTRACTS, SCHEMAS, ARCHITECTURE, AND DEVELOPMENT OWNERSHIP ARE DEFINED AND APPROVED.**

---

# 2. PRODUCT OVERVIEW

Build a Home Healthcare Nurse Marketplace connecting patients and their families with qualified nursing professionals who provide healthcare services at patients' homes.

The platform must support a hybrid marketplace model.

### Primary stakeholders

1. Patients / Customers.
2. Family Members / Caregivers.
3. Independent Nurses.
4. Nursing Agency Owners.
5. Agency Administrators and Staff.
6. Platform Administrators.
7. Finance and Operations Administrators.
8. Security and Audit Administrators, where appropriate.

### Marketplace model

The platform supports two provider types:

**Independent nurses**
- Register individually.
- Submit professional qualifications and registration information.
- Get verified.
- Publish eligible services.
- Manage pricing and availability.
- Receive and manage bookings.

**Nursing agencies**
- Register an organization.
- Submit business and licensing documents.
- Get verified.
- Onboard and manage nurses.
- Manage services and pricing.
- Receive booking requests.
- Assign qualified nurses to bookings.
- Monitor operational and financial performance.

**Patients**
- Register and manage profiles.
- Search nurses and agencies.
- Compare providers.
- Book home nursing services.
- Make payments.
- Track bookings.
- Submit reviews and complaints.

**Platform administrators**
- Manage platform operations.
- Verify nurses and agencies.
- Manage accounts.
- Monitor bookings and payments.
- Investigate complaints.
- Access operational and audit dashboards according to permissions.

---

# 3. MANDATORY TECHNOLOGY STACK

Use the following architecture unless a documented technical reason justifies a change. Any proposed change must be recorded in an Architecture Decision Record and approved before implementation.

## 3.1 Frontend

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- React Router.
- TanStack Query for server-state management.
- A suitable lightweight client-state solution, such as Zustand or Context API.
- Axios or a generated OpenAPI-compatible HTTP client.
- React Hook Form.
- Zod or equivalent schema validation.
- Lucide React.

Requirements:

- Modular feature-based architecture.
- Reusable components.
- Strict TypeScript configuration.
- Consistent error and loading states.
- Centralized API client.
- Authentication-aware routing.
- Permission-aware navigation.
- Responsive layouts.
- Accessibility-conscious UI.
- No hardcoded production API responses.
- No direct database or infrastructure access from frontend code.

## 3.2 Backend

- Node.js LTS.
- TypeScript.
- Express.js.
- MongoDB.
- Mongoose.
- Redis.
- RustFS.
- OpenAPI 3.1.
- Structured logging.
- Centralized error handling.
- Request validation.
- Authentication middleware.
- Authorization middleware.
- Background job processing only where justified.

Use a modular monolith.

Do not introduce microservices merely to demonstrate architectural complexity.

## 3.3 Infrastructure

- Docker.
- Docker Compose.
- MongoDB container.
- Redis container.
- RustFS container.
- Frontend container.
- Backend container.
- Logging and observability services.
- Persistent volumes.
- Health checks.
- Service-level networking.
- Environment-based configuration.

## 3.4 External integrations

- Google OAuth / OpenID Connect.
- Apple Sign in / OpenID Connect.
- Additional OIDC-compatible identity providers.
- Razorpay in test mode.
- Google Maps.
- Email and SMS providers.
- RustFS object storage.
- Optional real-time notifications using Socket.IO.

---

# PART A — PRODUCT REQUIREMENTS AND BUSINESS LOGIC

## 4. Stakeholder and Role Analysis

Define every stakeholder's:

- Objectives.
- Responsibilities.
- Permissions.
- Restrictions.
- Available operations.
- Dashboard requirements.
- Data access boundaries.
- Security requirements.
- Important workflows.

Create a complete Role-Permission Matrix.

Use least-privilege access.

Do not rely only on hiding frontend buttons. Enforce authorization in the backend for every protected operation.

## 5. Functional Requirements

Create uniquely identified requirements.

Examples:

- FR-AUTH-001.
- FR-PAT-001.
- FR-NUR-001.
- FR-AGY-001.
- FR-BOOK-001.
- FR-ADM-001.
- FR-LOG-001.
- FR-AUD-001.

### Module 1: Authentication and Authorization

Support:

- Username and password registration.
- Username and password login.
- Google authentication.
- Apple authentication.
- Extensible OAuth/OIDC provider architecture.
- Email verification.
- Mobile verification where required.
- Password reset.
- Account recovery.
- Access-token lifecycle.
- Refresh-token rotation.
- Session management.
- Logout.
- Logout from all sessions.
- Account suspension.
- Account reactivation.
- Role-based access control.
- Resource-level authorization.
- Account linking.
- Identity-provider management.
- Login history.
- Failed login monitoring.
- Suspicious authentication activity.

### Module 2: Patient Management

- Patient profiles.
- Multiple patient profiles under one account.
- Family members.
- Caregiver relationships.
- Medical information.
- Allergies.
- Relevant medical history.
- Emergency contacts.
- Multiple service addresses.
- Profile management.
- Privacy settings.
- Consent management.

Restrict access to medical information to authorized parties.

### Module 3: Independent Nurse Management

- Nurse registration.
- Personal details.
- Professional qualifications.
- Experience.
- Specializations.
- Nursing registration details.
- Professional documents.
- Certificates.
- Service areas.
- Languages.
- Credential verification.
- Verification status.
- Expiry tracking.
- Profile management.
- Service eligibility.

### Module 4: Agency Management

- Agency registration.
- Organization information.
- Business verification.
- Licensing documents.
- Agency staff management.
- Nurse onboarding.
- Nurse credential management.
- Agency service management.
- Pricing.
- Nurse allocation.
- Agency availability.
- Performance reports.

### Module 5: Nurse Marketplace

- Browse independent nurses.
- Browse agencies.
- Search by location.
- Search by specialization.
- Filter by qualifications.
- Filter by experience.
- Filter by price.
- Filter by availability.
- Sort by rating.
- Sort by price.
- Provider profiles.
- Agency profiles.
- Nurse comparison.
- Service coverage.
- Verification indicators.

### Module 6: Service Catalog

Include:

- General Nursing.
- Elderly Care.
- Post-operative Care.
- Wound Dressing.
- Injection and Medication Assistance.
- Mother and Baby Care.
- Palliative Care.
- Rehabilitation Assistance.
- Long-term Patient Care.
- Critical Patient Care.

For each service, define:

- Service identifier.
- Description.
- Required qualifications.
- Eligible provider types.
- Duration.
- Pricing model.
- Required patient information.
- Availability.
- Restrictions.
- Professional scope requirements.

### Module 7: Booking Management

Support:

- One-time visits.
- Hourly bookings.
- Daily bookings.
- 24-hour care.
- Long-term arrangements.

Include:

- Service selection.
- Provider selection.
- Patient selection.
- Service location.
- Date and time.
- Duration.
- Care requirements.
- Document attachments.
- Booking submission.
- Provider acceptance or rejection.
- Agency nurse assignment.
- Confirmation.
- Rescheduling.
- Cancellation.
- Replacement.
- Completion.
- History.

### Module 8: Patient Dashboard

- Profile overview.
- Search services.
- Recent bookings.
- Upcoming bookings.
- Active bookings.
- Booking history.
- Saved nurses.
- Payment history.
- Reviews.
- Complaints.
- Notifications.

### Module 9: Nurse Dashboard

- Profile.
- Verification status.
- Services.
- Pricing.
- Availability.
- Booking requests.
- Booking details.
- Upcoming appointments.
- Active services.
- Completed services.
- Earnings.
- Payouts.
- Reviews.
- Notifications.

### Module 10: Agency Dashboard

- Organization overview.
- Staff management.
- Nurse management.
- Credentials.
- Services.
- Pricing.
- Booking requests.
- Nurse assignments.
- Booking monitoring.
- Revenue.
- Commission reports.
- Staff performance.

### Module 11: Payments

- Booking cost calculation.
- Platform commission.
- Agency commission.
- Online payments.
- Payment confirmation.
- Transaction history.
- Invoices.
- Refunds.
- Nurse payouts.
- Agency payouts.
- Financial reports.

Use Razorpay test mode.

Never store raw card details.

Use idempotency for payment-related operations.

### Module 12: Reviews

- Nurse ratings.
- Agency ratings.
- Written reviews.
- Verified booking reviews.
- Review moderation.
- Inappropriate review reporting.

### Module 13: Notifications

- Registration.
- Verification.
- Booking requests.
- Acceptance and rejection.
- Payment.
- Reminders.
- Cancellation.
- Rescheduling.
- Nurse assignment.
- Completion.
- Refund.
- Account-security notifications.

Support in-app notifications and email/SMS where appropriate.

### Module 14: Administration

- Platform dashboard.
- Patient management.
- Nurse management.
- Agency management.
- Verification.
- Service categories.
- Booking management.
- Payment management.
- Commission configuration.
- Refunds.
- Complaints.
- Reviews.
- Reports.
- Account suspension.
- Platform settings.

---

# PART B — API CONTRACT-FIRST DEVELOPMENT

## 6. API Contract Is the Single Source of Truth

Before frontend or backend implementation begins, establish a complete API contract.

The frontend and backend teams must agree on:

- Endpoint names.
- HTTP methods.
- URL structures.
- Authentication requirements.
- Authorization requirements.
- Request parameters.
- Request body schemas.
- Response schemas.
- Status codes.
- Error formats.
- Pagination.
- Sorting.
- Filtering.
- Validation.
- Idempotency.
- Rate limits.
- Data ownership.
- Versioning.
- File-upload workflows.

No team may independently change an agreed contract.

Every contract change must go through a documented change process.

## 7. OpenAPI 3.1 Specification

Create a complete OpenAPI 3.1 specification.

The OpenAPI document must cover every backend endpoint.

For every endpoint document:

1. Unique operation ID.
2. HTTP method.
3. Path.
4. Description.
5. Tags.
6. Authentication requirements.
7. Required permissions.
8. Path parameters.
9. Query parameters.
10. Request body.
11. Request schema.
12. Response schemas.
13. HTTP status codes.
14. Error responses.
15. Validation constraints.
16. Pagination behavior.
17. Rate-limit behavior.
18. Idempotency requirements.
19. Example requests.
20. Example responses.

Organize endpoints into modules:

- Authentication.
- Users.
- Patients.
- Nurses.
- Agencies.
- Services.
- Marketplace.
- Bookings.
- Payments.
- Reviews.
- Notifications.
- Documents.
- Administration.
- Logging.
- Auditing.
- Reporting.
- Health and system status.

Use reusable OpenAPI components for:

- Schemas.
- Parameters.
- Responses.
- Security schemes.
- Request bodies.
- Error models.

Generate API documentation from the approved specification.

## 8. API Design Standards

Use:

- REST resource-oriented design.
- `/api/v1` versioning.
- Correct HTTP methods and status codes.
- Consistent naming.
- Consistent JSON structures.
- Explicit validation.
- Pagination.
- Filtering.
- Sorting.
- Safe partial updates.
- Idempotency for operations that require it.
- Consistent authorization.
- Backward-compatible contract changes where possible.

Use RFC 9457 Problem Details for standardized error responses.

Define a consistent response convention and document when an endpoint returns a resource directly versus an envelope.

Do not return arbitrary inconsistent structures.

Define a standard pagination contract.

For example, cursor-based pagination should be considered for collections that may grow significantly.

Use correlation/request IDs and distributed trace context.

Do not expose internal stack traces or sensitive infrastructure information to clients.

## 9. Shared Contract and Schema Strategy

Choose one canonical source for API contracts.

Recommended approach:

- OpenAPI 3.1 is the authoritative external API contract.
- Shared TypeScript types and frontend clients are generated from the approved contract.
- Backend runtime request validation must conform to the same contract.
- Use code generation or a documented schema-generation process to avoid manually duplicated definitions.
- CI must detect contract drift.

If Zod or another runtime schema library is selected, document how it stays synchronized with OpenAPI.

Never allow frontend and backend teams to maintain contradictory request or response schemas.

## 10. API Contract Deliverables

Create:

- `openapi.yaml` or organized OpenAPI specification files.
- API endpoint catalog.
- Request schema documentation.
- Response schema documentation.
- Shared error schema.
- Authentication scheme documentation.
- Authorization requirements.
- Pagination specification.
- File-upload API specification.
- API versioning policy.
- Idempotency specification.
- API change-management policy.
- Frontend generated client.
- API contract test suite.
- API examples.

---

# PART C — AUTHENTICATION AND AUTHORIZATION ARCHITECTURE

## 11. Authentication Methods

Support three authentication capabilities.

### A. Username and Password

- Unique username.
- Email address.
- Secure password storage.
- Password policy.
- Password reset.
- Email verification.
- Failed login protection.
- Login throttling.
- Secure account recovery.

Use Argon2id for password hashing where supported and appropriately configured. Document parameters and migration strategy.

Never store plaintext passwords.

### B. Google Sign-In

Implement Google authentication using OpenID Connect.

Validate:

- Issuer.
- Audience.
- Signature.
- Expiration.
- Nonce where applicable.
- Redirect URI.
- State.
- Provider identity.

### C. Apple Sign-In

Implement Sign in with Apple using the appropriate OpenID Connect flow.

Account for:

- Private relay email addresses.
- Provider-specific identity information.
- User-consent behavior.
- Identity-token validation.
- Callback security.
- Account linking.

### D. Provider-Agnostic Architecture

Design an identity-provider abstraction.

Possible conceptual structure:

- IdentityProvider interface.
- GoogleProvider adapter.
- AppleProvider adapter.
- Future OIDCProvider adapters.
- AuthenticationService.
- AccountLinkingService.
- SessionService.
- TokenService.

Do not couple application user records directly to one OAuth provider.

Store external identities separately from application credentials.

Use a stable provider identifier and provider subject identifier.

Do not link accounts solely because two providers return the same email address. Require an appropriately verified and secure account-linking process.

## 12. Authentication Security

Use current security best practices.

Consider:

- OAuth 2.0 / OpenID Connect.
- Authorization Code Flow.
- PKCE where applicable.
- Secure state validation.
- Nonce validation.
- Redirect URI allowlisting.
- Short-lived access tokens.
- Refresh-token rotation.
- Refresh-token reuse detection.
- Session revocation.
- Secure HTTP-only cookies where appropriate.
- SameSite and Secure cookie configuration.
- CSRF protection.
- Login throttling.
- Brute-force protection.
- Credential stuffing protection.
- Account enumeration prevention.
- Security-event logging.

Use JWT only where justified.

Do not store sensitive long-lived tokens in browser localStorage.

Document the token/session architecture and threat model.

## 13. Authorization

Implement:

- Role-Based Access Control.
- Resource-level authorization.
- Ownership validation.
- Organization-level access boundaries.
- Least privilege.
- Permission checks in backend services.
- Administrative permission separation.

Define roles and permissions independently.

A role must not automatically grant access to every resource.

---

# PART D — DATABASE AND SCHEMA DOCUMENTATION

## 14. MongoDB Schema Architecture

Define all collections and their relationships before implementation.

Consider:

- Users.
- UserIdentities.
- Sessions.
- RefreshTokens.
- PatientProfiles.
- FamilyMembers.
- Nurses.
- Agencies.
- AgencyStaff.
- Services.
- ServiceCategories.
- Addresses.
- Availability.
- Bookings.
- BookingAssignments.
- Payments.
- Transactions.
- Reviews.
- Notifications.
- Documents.
- VerificationRecords.
- Complaints.
- Refunds.
- Payouts.
- AuditEvents.
- PlatformSettings.
- CacheOutboxEvents, if required.
- LoginSecurityEvents, where appropriate.

For each collection document:

- Purpose.
- Field names.
- Data types.
- Required fields.
- Optional fields.
- Defaults.
- Validation.
- Relationships.
- Unique constraints.
- Indexes.
- TTL policies where appropriate.
- Data retention.
- Sensitive fields.
- Access restrictions.

Define MongoDB indexes for important query patterns.

Use transactions for multi-document operations where correctness requires them and deployment topology supports them.

Do not assume MongoDB references automatically enforce referential integrity.

Define how consistency is maintained.

## 15. Schema Documentation Deliverables

Produce:

1. Database architecture document.
2. Collection catalog.
3. Detailed schema specification.
4. Relationship diagram.
5. Index strategy.
6. Data lifecycle documentation.
7. Migration strategy.
8. Seed-data strategy.
9. Data validation rules.
10. Sensitive-data classification.
11. Backup and restore strategy.

Keep API schemas, database schemas, and frontend view models conceptually separate.

Do not expose MongoDB internal documents directly as public API responses.

---

# PART E — REDIS CACHING ARCHITECTURE

## 16. Redis Is Mandatory

Use Redis as the caching infrastructure.

Implement a documented write-through caching strategy for appropriate data.

MongoDB remains the system of record.

Redis must never become the only authoritative storage for important business records.

## 17. Write-Through Caching

Define:

- Which resources are cached.
- Cache key conventions.
- Cache value formats.
- TTL policies.
- Cache versioning.
- Cache invalidation.
- Cache update behavior.
- Failure behavior.
- Recovery behavior.
- Cache consistency guarantees.

Potential cache candidates:

- Public service categories.
- Public provider profile summaries.
- Marketplace search results.
- Frequently accessed non-sensitive configuration.
- Public-facing availability summaries, with appropriate freshness controls.

Do not cache sensitive patient medical records, authentication secrets, or private documents without a documented security justification.

For mutations:

1. Validate the request.
2. Persist the authoritative change in MongoDB.
3. Update or invalidate the corresponding cache according to the resource's consistency policy.
4. Use an outbox or retryable mechanism when reliable cache synchronization is required.
5. Record cache synchronization failures.
6. Define behavior when Redis is unavailable.

Do not claim atomic MongoDB/Redis consistency unless it is actually implemented.

Document the difference between write-through, cache-aside, and invalidation strategies.

Use write-through where required, and use alternative caching strategies only where a justified technical decision is recorded.

## 18. Redis Additional Responsibilities

Evaluate Redis for:

- Rate limiting.
- Short-lived verification challenges.
- Temporary workflow state.
- Session-related data where appropriate.
- Background job coordination if a queue is selected.
- Distributed locks only when justified and designed safely.

Define key prefixes, TTLs, eviction policy, memory limits, persistence requirements, and operational monitoring.

Create cache tests covering:

- Cache hit.
- Cache miss.
- Cache update.
- Cache invalidation.
- TTL expiry.
- Redis outage.
- Stale data handling.
- Concurrent writes.
- Recovery after failure.

---

# PART F — RUSTFS OBJECT STORAGE

## 19. RustFS Is Mandatory

Use RustFS as the application's object-storage layer.

Run it through Docker.

Use its S3-compatible interface through an application-level storage abstraction.

Do not tightly couple business modules to RustFS-specific implementation details.

## 20. Object Storage Use Cases

Support storage for:

- Nurse identity documents.
- Professional certificates.
- Agency documents.
- Profile photographs.
- Permitted patient attachments.
- Booking-related documents.
- Generated invoices where appropriate.
- Exported reports.
- Audit archives where appropriate.

## 21. Object Storage Architecture

MongoDB stores file metadata and ownership references.

RustFS stores the actual binary objects.

Define:

- Bucket strategy.
- Object naming strategy.
- Metadata model.
- Access policies.
- Private/public object classification.
- Presigned URL workflow.
- Upload authorization.
- Download authorization.
- Retention.
- Deletion.
- Backup.
- Recovery.

Use private buckets by default.

Use short-lived presigned URLs where suitable.

Never expose private bucket credentials in frontend code.

## 22. File Security

Implement:

- File size limits.
- MIME validation.
- File signature validation.
- Allowed file extensions.
- Secure file naming.
- Malware-scanning integration or a documented scanning extension point.
- Authorization before upload and download.
- Protection against path traversal.
- Restricted file visibility.
- Encryption in transit.
- Encryption at rest where supported and configured.
- Document access audit events.

Verify the actual RustFS version and S3-compatible functionality against its official documentation before relying on specific features.

## 23. RustFS Deliverables

Create:

- Docker configuration.
- Bucket initialization strategy.
- Storage service abstraction.
- Upload API contracts.
- Download API contracts.
- Presigned URL workflow.
- File metadata schema.
- Access-control rules.
- Backup/restore instructions.
- Storage testing suite.

---

# PART G — LOGGING AND OBSERVABILITY DASHBOARD

## 24. Operational Logging System

Build a proper operational logging system.

Use structured JSON logs.

Evaluate:

- Pino or equivalent structured logger.
- OpenTelemetry instrumentation.
- Request correlation IDs.
- Trace IDs.
- Metrics.
- Centralized log collection.
- Dashboard visualization.

A practical Dockerized observability stack may use:

- Grafana.
- Loki.
- Grafana Alloy or a suitable collector.
- OpenTelemetry instrumentation.

Avoid introducing an unnecessarily complicated monitoring architecture.

## 25. Logging Dashboard

Create an administrator/operations dashboard showing:

- Total requests.
- Requests per minute.
- API latency.
- Error rates.
- HTTP status distributions.
- Backend errors.
- Authentication failures.
- Failed background tasks.
- MongoDB health.
- Redis health.
- RustFS health.
- Container health.
- Recent critical events.

Support filters for:

- Time range.
- Log level.
- Service.
- Module.
- Endpoint.
- Request ID.
- Trace ID.
- HTTP status.
- Error category.

Provide useful log details without exposing secrets or sensitive healthcare information.

## 26. Logging Security

Never log:

- Passwords.
- Access tokens.
- Refresh tokens.
- OAuth secrets.
- Raw authorization headers.
- Payment credentials.
- Full medical records.
- Unnecessary personally identifiable information.

Define:

- Redaction.
- Log retention.
- Access permissions.
- Sensitive-data handling.
- Log archival.
- Operational alerting.

Create a separate logging dashboard from the business audit dashboard.

---

# PART H — AUDITING DASHBOARD

## 27. Audit System

Implement an audit system for security-sensitive and business-critical actions.

Audit records must answer:

- Who performed the action?
- What action was performed?
- Which resource was affected?
- When did it happen?
- From which application context?
- What was the outcome?
- Was the action successful or rejected?
- What relevant changes occurred?

## 28. Audit Events

Capture events such as:

- User registration.
- Login and logout.
- Failed login attempts.
- OAuth account linking.
- Password changes.
- Role and permission changes.
- Account suspension.
- Nurse verification approval/rejection.
- Agency verification.
- Document upload and access.
- Booking creation.
- Booking acceptance/rejection.
- Booking cancellation.
- Nurse assignment.
- Payment confirmation.
- Refund initiation.
- Payout actions.
- Medical-information access where appropriate.
- Administrative operations.
- Security-policy changes.

## 29. Audit Event Schema

Define a consistent event structure containing appropriate fields such as:

- Event ID.
- Event type.
- Actor ID.
- Actor role.
- Organization context.
- Action.
- Resource type.
- Resource ID.
- Timestamp.
- Outcome.
- Request ID.
- Trace ID.
- Source context.
- Change metadata.
- Reason or justification where required.
- Integrity metadata.

Avoid copying entire sensitive documents or medical records into audit entries.

Use minimal necessary before/after metadata.

## 30. Audit Integrity

Audit records must be append-only at the application level.

Use restrictive database permissions.

Evaluate hash chaining or periodic signed integrity checkpoints.

Archive records to object storage when appropriate.

Do not claim that a normal MongoDB collection is inherently immutable or tamper-proof.

Document the actual integrity guarantees and limitations.

## 31. Audit Dashboard

Create screens for:

- Audit overview.
- Recent audit events.
- Actor-based search.
- Resource-based search.
- Event-type filtering.
- Date-range filtering.
- Success/failure filtering.
- Detailed event inspection.
- Change history.
- Administrative activity.
- Security activity.
- Export of authorized audit reports.

Restrict access to audit records using dedicated permissions.

Record access to sensitive audit data where appropriate.

---

# PART I — FRONTEND DESIGN SYSTEM AND GOOGLE STITCH

## 32. Mandatory Google Stitch

Use Google Stitch to generate actual application screens.

Do not substitute text-only design descriptions for the requested screens.

Create the design system first.

Then generate screens for all user roles.

Use a consistent professional healthcare marketplace visual language.

Design qualities:

- Trustworthy.
- Modern.
- Premium.
- Accessible.
- Responsive.
- Clear information hierarchy.
- Consistent spacing.
- Consistent typography.
- Consistent color tokens.
- Reusable components.
- Useful empty/loading/error states.

## 33. Design System Documentation

Create a formal design system specification containing:

- Color tokens.
- Typography scale.
- Spacing scale.
- Border radius.
- Elevation.
- Layout breakpoints.
- Grid system.
- Component states.
- Buttons.
- Inputs.
- Selects.
- Tables.
- Cards.
- Modals.
- Navigation.
- Sidebar.
- Breadcrumbs.
- Notifications.
- Status indicators.
- Charts.
- Data tables.
- Accessibility rules.

Define a reusable component inventory.

Create design tokens in a format that can be translated into frontend theme configuration.

## 34. Design Schema

For every screen define:

- Screen ID.
- Screen name.
- User role.
- Route.
- Purpose.
- Layout.
- Components.
- Data required.
- API dependencies.
- User actions.
- Permission requirements.
- Validation.
- Loading state.
- Empty state.
- Error state.
- Success state.
- Responsive behavior.

The design schema must be connected to the API contract.

Do not design forms whose fields have no corresponding API or documented business purpose.

Do not create frontend actions that the backend cannot support.

## 35. Required Patient Screens

1. Landing page.
2. Registration.
3. Login.
4. Authentication provider selection.
5. Onboarding.
6. Dashboard.
7. Service categories.
8. Nurse marketplace.
9. Search and filtering.
10. Nurse profile.
11. Agency profile.
12. Provider comparison.
13. Booking.
14. Booking confirmation.
15. Payment.
16. Booking tracking.
17. Booking history.
18. Patient profile.
19. Family members.
20. Saved nurses.
21. Reviews.
22. Notifications.
23. Support and complaints.

## 36. Required Nurse Screens

1. Registration.
2. Login.
3. Onboarding.
4. Document upload.
5. Verification status.
6. Dashboard.
7. Profile management.
8. Service management.
9. Pricing management.
10. Availability calendar.
11. Booking requests.
12. Booking details.
13. Upcoming appointments.
14. Completed services.
15. Earnings.
16. Payout history.
17. Reviews.
18. Notifications.

## 37. Required Agency Screens

1. Registration.
2. Login.
3. Verification.
4. Dashboard.
5. Organization profile.
6. Nurse management.
7. Add nurse.
8. Credential management.
9. Service management.
10. Pricing.
11. Booking requests.
12. Nurse assignment.
13. Booking monitoring.
14. Financial reports.
15. Staff management.

## 38. Required Administration Screens

1. Admin login.
2. Admin dashboard.
3. User management.
4. Nurse verification.
5. Agency verification.
6. Credential review.
7. Service categories.
8. Booking management.
9. Payment management.
10. Commission management.
11. Refund management.
12. Complaint management.
13. Review moderation.
14. Reports.
15. Platform settings.
16. Operational logging dashboard.
17. Audit dashboard.
18. Audit event detail.
19. System health dashboard.
20. Security activity dashboard.

---

# PART J — PARALLEL SUBAGENT DEVELOPMENT

## 39. Mandatory Parallel Development

Use subagents for independent workstreams wherever the development environment supports them.

Do not create subagents merely to increase activity.

Every subagent must have:

- A clearly defined scope.
- A named owner.
- Input documents.
- Expected deliverables.
- Dependencies.
- File ownership.
- Contract references.
- Testing responsibilities.
- Acceptance criteria.

A subagent must not silently modify another subagent's owned module.

## 40. Recommended Subagent Structure

### Agent 0 — Principal Architect / Integrator

Responsibilities:

- Own architecture.
- Maintain project-wide standards.
- Approve API contracts.
- Maintain the integration plan.
- Resolve cross-module conflicts.
- Review architectural decisions.
- Coordinate parallel agents.
- Approve integration.

Must not allow implementation to diverge from approved contracts.

### Agent 1 — API Contract and Documentation

Responsibilities:

- API endpoint catalog.
- OpenAPI 3.1.
- Shared schemas.
- Request and response models.
- Error conventions.
- API versioning.
- Contract examples.
- Contract validation.
- Generated client configuration.

### Agent 2 — Authentication and Security

Responsibilities:

- Username/password authentication.
- Google OIDC.
- Apple OIDC.
- Provider abstraction.
- Account linking.
- Sessions.
- Refresh-token rotation.
- RBAC.
- Security events.
- Authentication testing.

### Agent 3 — Database and Data Architecture

Responsibilities:

- MongoDB collection schemas.
- Mongoose models.
- Indexes.
- Relationships.
- Migrations.
- Seed data.
- Data validation.
- Data lifecycle.
- Database tests.

### Agent 4 — Core Backend and Marketplace

Responsibilities:

- Patient module.
- Nurse module.
- Agency module.
- Services.
- Marketplace.
- Provider search.
- Profile management.
- API implementation.
- Endpoint tests.

### Agent 5 — Booking and Payment Backend

Responsibilities:

- Booking lifecycle.
- Booking state transitions.
- Availability checks.
- Nurse assignment.
- Cancellation.
- Payment workflows.
- Refund workflows.
- Idempotency.
- Concurrency handling.
- Integration tests.

### Agent 6 — Frontend Patient and Marketplace

Responsibilities:

- Patient portal.
- Registration and login integration.
- Search and discovery.
- Provider profiles.
- Booking UI.
- Patient dashboard.
- API client integration.
- Frontend tests.

### Agent 7 — Frontend Nurse and Agency

Responsibilities:

- Nurse portal.
- Agency portal.
- Onboarding.
- Credential upload.
- Service management.
- Availability.
- Booking operations.
- Earnings.
- Frontend tests.

### Agent 8 — Admin, Logging and Audit

Responsibilities:

- Admin portal.
- Operational logging dashboard.
- Audit dashboard.
- Security activity.
- User management.
- Verification.
- Booking oversight.
- Financial administration.
- Dashboard tests.

### Agent 9 — Infrastructure and DevOps

Responsibilities:

- Dockerfiles.
- Docker Compose.
- MongoDB container.
- Redis container.
- RustFS container.
- Nginx configuration.
- Health checks.
- Volumes.
- Environment management.
- Observability infrastructure.
- Backup and restore documentation.

### Agent 10 — Independent QA and Test Automation

Responsibilities:

- API contract tests.
- Endpoint-level tests.
- Authentication tests.
- Authorization tests.
- Database tests.
- Integration tests.
- Frontend tests.
- End-to-end tests.
- Regression tests.
- Test reports.
- Defect verification.

The QA agent must independently validate implementations and must not merely repeat the implementation agent's assertions.

## 41. Parallel Work Coordination

Before spawning agents:

1. Finalize project architecture.
2. Finalize repository structure.
3. Finalize API contracts.
4. Finalize database schemas.
5. Finalize shared TypeScript conventions.
6. Define module ownership.
7. Define branch and merge strategy.
8. Define shared dependencies.
9. Define acceptance criteria.

Use separate branches or isolated workspaces where supported.

Avoid simultaneous edits to the same files.

Use a single integration owner.

Require peer review before merging.

Every integration must pass the agreed CI checks.

If the environment cannot create true independent subagents, explicitly state the limitation and use isolated workstreams. Never claim parallel execution occurred when it did not.

---

# PART K — PARALLEL ENDPOINT TESTING

## 42. Every Endpoint Must Be Tested

Every API endpoint must have its own test specification and test evidence.

Testing must occur in parallel wherever dependencies permit.

Do not wait until all backend development is complete before testing.

## 43. Endpoint Test Matrix

For each endpoint, test:

1. Successful request.
2. Invalid request body.
3. Missing required fields.
4. Invalid data types.
5. Invalid path parameters.
6. Invalid query parameters.
7. Missing authentication.
8. Invalid or expired authentication.
9. Insufficient permissions.
10. Resource ownership violation.
11. Resource not found.
12. Duplicate operation.
13. Conflict.
14. Rate limiting where applicable.
15. Database failure.
16. Cache failure where relevant.
17. External service failure where relevant.
18. Correct response schema.
19. Correct HTTP status code.
20. Correct error schema.

Not every case applies to every endpoint. Record applicable and non-applicable cases with reasons.

## 44. Testing Categories

Use:

- Unit tests.
- Integration tests.
- API contract tests.
- OpenAPI conformance tests.
- Authorization tests.
- Database tests.
- Cache tests.
- Object storage tests.
- Security tests.
- End-to-end tests.
- Regression tests.

Select an appropriate test framework and document it.

## 45. Endpoint Completion Definition

An endpoint is not complete merely because it returns a successful response.

It must have:

- Approved contract.
- Implementation.
- Request validation.
- Authentication checks.
- Authorization checks.
- Correct business logic.
- Correct database behavior.
- Error handling.
- Response validation.
- Automated tests.
- API documentation.
- QA approval.

Maintain an endpoint tracking table with:

- Endpoint ID.
- Method.
- Path.
- Owning agent.
- Contract status.
- Implementation status.
- Test status.
- Security status.
- Integration status.
- Final approval.

No endpoint may be marked complete without test evidence.

---

# PART L — BOOKING WORKFLOW AND BUSINESS RULES

## 46. Booking State Machine

Define valid booking states.

Suggested states:

- PENDING.
- ACCEPTED.
- REJECTED.
- PAYMENT_PENDING.
- CONFIRMED.
- ASSIGNED.
- IN_PROGRESS.
- COMPLETED.
- CANCELLED.
- DISPUTED.
- REFUND_PENDING.
- REFUNDED.

Define:

- Allowed transitions.
- Responsible roles.
- Preconditions.
- Side effects.
- Notifications.
- Audit events.
- Payment implications.

Prevent:

- Double booking.
- Overlapping appointments.
- Unauthorized status transitions.
- Duplicate payments.
- Duplicate assignment.
- Unauthorized booking access.
- Invalid cancellation.
- False completion.

Use concurrency-safe booking logic.

## 47. Healthcare Safeguards

- Only verified professionals can accept regulated nursing assignments.
- Service eligibility must match verified qualifications and professional scope.
- Agencies may assign only eligible nurses.
- Patient information must be accessible only to authorized parties.
- Medical data must be protected.
- Only completed bookings can receive verified reviews.
- Payments, refunds, and commissions must be auditable.
- Emergency-service disclaimers must be clear.
- The platform must not imply that it replaces emergency medical services.

Clearly distinguish legal requirements from recommended safeguards.

Identify Indian privacy, healthcare, data protection, and professional-registration requirements requiring legal or regulatory verification.

---

# PART M — DOCKERIZATION AND INFRASTRUCTURE

## 48. Mandatory Dockerization

The entire application must be runnable through Docker Compose.

A developer should be able to clone the repository, configure environment variables, and start the system without manually installing MongoDB, Redis, or RustFS locally.

## 49. Required Containers

1. Frontend.
2. Backend.
3. MongoDB.
4. Redis.
5. RustFS.
6. Reverse proxy, if required.
7. Logging and observability services.

Use separate development and production-like configurations where appropriate.

Do not expose internal infrastructure ports unnecessarily.

## 50. Docker Requirements

Provide:

- Frontend Dockerfile.
- Backend Dockerfile.
- Docker Compose configuration.
- `.dockerignore` files.
- `.env.example`.
- Nginx configuration.
- Persistent volumes.
- Service network.
- Health checks.
- Restart policies.
- Graceful shutdown.
- Environment configuration.
- Startup dependencies.
- Container logs.
- Backup and restore documentation.

Use multi-stage builds where appropriate.

Run application containers as non-root users where feasible.

Use pinned image versions and documented update procedures.

Never commit real credentials.

## 51. Container Communication

The backend must communicate with services using Docker Compose service names.

For example:

- MongoDB hostname: `mongodb`.
- Redis hostname: `redis`.
- RustFS hostname: `rustfs`.

Do not use `localhost` inside a backend container to reach another container.

## 52. Docker Acceptance Tests

Verify:

- All services build.
- All services start.
- Health checks pass.
- Frontend can access backend.
- Backend can access MongoDB.
- Backend can access Redis.
- Backend can access RustFS.
- MongoDB data survives restart.
- RustFS objects survive restart.
- Environment variables are loaded correctly.
- The complete authentication flow works.
- A booking can be created and accepted.
- Logging and auditing work.
- A clean setup can be reproduced.

---

# PART N — SECURITY, PRIVACY AND RELIABILITY

## 53. Security Requirements

Implement and document:

- Secure authentication.
- RBAC.
- Resource authorization.
- Input validation.
- Output encoding.
- Rate limiting.
- Secure headers.
- CORS.
- CSRF protection where applicable.
- Secure cookies.
- Secret management.
- Password hashing.
- OAuth validation.
- File validation.
- Upload access controls.
- Database access controls.
- Sensitive-data redaction.
- Audit trails.
- Dependency scanning.
- Container security.
- Error handling.
- Session revocation.

Use OWASP guidance appropriate to the application and API threat model.

## 54. Reliability

Define:

- Health checks.
- Readiness checks.
- Graceful shutdown.
- Retry behavior.
- Timeout behavior.
- External-service failure handling.
- Database failure behavior.
- Redis failure behavior.
- RustFS failure behavior.
- Idempotency.
- Backup and recovery.
- Monitoring and alerting.

Do not silently swallow failures.

Do not retry non-idempotent operations without an idempotency strategy.

---

# PART O — PROJECT DOCUMENTATION AND REPOSITORY STRUCTURE

## 55. Mandatory Documentation Directory

Create a dedicated documentation structure.

Suggested layout:

docs/
  product/
    PRD.md
    functional-requirements.md
    non-functional-requirements.md
    user-roles.md
    role-permission-matrix.md
    user-journeys.md
    business-rules.md

  architecture/
    system-architecture.md
    architecture-decisions/
    deployment-architecture.md
    security-architecture.md
    authentication-architecture.md
    caching-architecture.md
    object-storage-architecture.md
    observability-architecture.md

  database/
    collection-catalog.md
    schema-specification.md
    relationships.md
    indexes.md
    migrations.md

  api/
    openapi.yaml
    endpoint-catalog.md
    request-schemas.md
    response-schemas.md
    error-conventions.md
    authentication.md
    pagination.md
    versioning.md
    contract-change-policy.md

  design/
    design-system.md
    design-tokens.json
    component-inventory.md
    screen-inventory.md
    design-schema.md
    user-flows.md

  testing/
    test-strategy.md
    endpoint-test-matrix.md
    contract-test-report.md
    integration-test-report.md
    end-to-end-test-report.md
    security-test-report.md

  operations/
    docker-setup.md
    environment-variables.md
    logging.md
    auditing.md
    backup-restore.md
    troubleshooting.md

  project-management/
    agent-ownership.md
    implementation-roadmap.md
    task-tracker.md
    integration-status.md
    release-checklist.md

## 56. Architecture Decision Records

Create an ADR for every important architectural decision.

Use a consistent template:

- ADR identifier.
- Title.
- Status.
- Context.
- Decision.
- Alternatives considered.
- Advantages.
- Disadvantages.
- Security implications.
- Operational implications.
- Consequences.
- Date.

Important decisions must include:

- Modular monolith.
- API-first development.
- OpenAPI 3.1.
- TypeScript.
- Authentication architecture.
- OAuth provider abstraction.
- Token/session strategy.
- MongoDB schema design.
- Redis write-through strategy.
- RustFS object storage.
- Logging architecture.
- Audit integrity.
- Docker Compose.
- Testing architecture.
- Frontend state management.

Do not silently change accepted decisions.

---

# PART P — MVP PRIORITIZATION AND INVESTOR DEMONSTRATION

## 57. Feature Prioritization

Classify features:

- P0: Mandatory for investor demonstration.
- P1: Important but optional for initial demonstration.
- P2: Future enhancements.

The existing investor demonstration deadline is 18 December 2026, 5:00 PM.

Prioritize a working end-to-end product over an incomplete collection of advanced features.

### P0 features

- Authentication with username/password.
- At least one functioning OAuth provider integration if credentials and callback configuration are available; otherwise demonstrate a clearly labeled integration-ready flow without falsely claiming a live integration.
- Patient registration.
- Independent nurse registration.
- Agency registration.
- Admin nurse verification.
- Marketplace browsing.
- Nurse profile viewing.
- Booking creation.
- Nurse acceptance/rejection.
- Patient booking status.
- Admin booking monitoring.
- Basic agency nurse management.
- Essential API contracts and documentation.
- Dockerized application.
- Logging and audit event capture.
- Professional responsive UI.

### P1 features

- Additional OAuth provider integration.
- Advanced search.
- Agency allocation improvements.
- Razorpay sandbox.
- Reviews.
- In-app notifications.
- Availability calendar.
- Advanced logging filters.
- Audit export.
- Advanced operational metrics.

### P2 features

- Live GPS tracking.
- Video consultations.
- AI recommendations.
- Automated scheduling.
- Subscription plans.
- Advanced analytics.
- Native mobile applications.
- Multi-city expansion.
- Advanced fraud detection.

Do not fake functionality for the investor demo.

Clearly label simulated external integrations and test-mode payments.

## 58. Investor Demonstration Workflow

Create a complete demo scenario:

1. Patient registers.
2. Nurse registers.
3. Admin verifies nurse.
4. Patient searches for a service.
5. Patient opens a nurse profile.
6. Patient submits a booking.
7. Nurse receives request.
8. Nurse accepts.
9. Patient sees confirmation.
10. Admin monitors the booking.
11. Audit dashboard records important actions.
12. Logging dashboard displays operational activity.

Also demonstrate the agency workflow where feasible.

---

# PART Q — REQUIRED FINAL DELIVERABLES

Produce the following deliverables before implementation.

## Product and business

1. Product Requirements Document.
2. Functional Requirements Specification.
3. Non-Functional Requirements.
4. Role-Permission Matrix.
5. User Journeys.
6. Booking State Machine.
7. Business Rules.
8. MVP Prioritization.

## Database and contracts

9. MongoDB Schema Specification.
10. Database Relationship Diagram.
11. Index Specification.
12. API Endpoint Catalog.
13. OpenAPI 3.1 Specification.
14. Shared Request and Response Schemas.
15. Standard Error Contract.
16. API Versioning Policy.
17. Contract Testing Strategy.

## Architecture

18. System Architecture.
19. Frontend Architecture.
20. Backend Architecture.
21. Authentication Architecture.
22. OAuth Provider Architecture.
23. Authorization Architecture.
24. Redis Caching Architecture.
25. RustFS Storage Architecture.
26. Logging Architecture.
27. Audit Architecture.
28. Docker Deployment Architecture.
29. Security Architecture.
30. Architecture Decision Records.

## UI and design

31. Google Stitch Design System.
32. Design Tokens.
33. Component Inventory.
34. Complete Screen Inventory.
35. Design Schema.
36. API-to-Screen Mapping.

## Engineering execution

37. Subagent Ownership Matrix.
38. Repository Structure.
39. Development Branch Strategy.
40. Endpoint Test Matrix.
41. Test Automation Strategy.
42. CI/CD Strategy.
43. Docker Setup and Operations Guide.
44. Backup and Restore Guide.
45. Integration Plan.
46. Implementation Roadmap.
47. Investor Demonstration Checklist.

---

# PART R — EXECUTION PHASES AND APPROVAL GATES

Do not execute all phases simultaneously without dependency control.

### Phase 0: Discovery

- Confirm scope.
- Identify assumptions.
- Identify risks.
- Define roles.
- Define workflows.
- Prioritize requirements.

Deliverable: Approved PRD and FRS.

### Phase 1: Architecture

- System architecture.
- Repository structure.
- Database design.
- Authentication design.
- Caching design.
- Storage design.
- Logging and auditing design.
- Docker design.
- ADRs.

Deliverable: Approved architecture pack.

### Phase 2: Contract First

- Endpoint catalog.
- OpenAPI 3.1.
- Request and response schemas.
- Error conventions.
- Authentication requirements.
- Authorization matrix.
- Pagination and filtering.
- Contract examples.
- Generated frontend types/client.
- Contract validation.

Deliverable: Approved API contract.

**Frontend and backend implementation cannot begin until this phase is approved.**

### Phase 3: Design System

- Google Stitch design generation.
- Design tokens.
- Component inventory.
- Screen inventory.
- Design schema.
- API-to-screen mapping.

Deliverable: Approved UI design package.

### Phase 4: Parallel Development

Assign the approved subagent workstreams.

Each agent implements only its assigned modules and follows the shared contracts.

### Phase 5: Parallel Testing

Test endpoints as soon as they are implemented.

QA independently verifies:

- Contract conformance.
- Business logic.
- Authentication.
- Authorization.
- Failure behavior.
- Data correctness.
- Cache behavior.
- Storage behavior.

### Phase 6: Integration

- Merge approved modules.
- Run integration tests.
- Resolve contract mismatches.
- Run end-to-end workflows.
- Run regression tests.

### Phase 7: Docker and Deployment Validation

- Build containers.
- Start Compose stack.
- Verify health checks.
- Verify persistence.
- Verify logs.
- Verify audit records.
- Verify core marketplace workflows.

### Phase 8: Investor Readiness

- Validate demo scenario.
- Verify all P0 features.
- Fix critical bugs.
- Prepare seed/demo data.
- Verify responsive design.
- Prepare a known-limitations document.

---

# FINAL EXECUTION RULES

1. Do not start coding immediately.
2. Do not skip product discovery.
3. Do not skip database schemas.
4. Do not skip API contracts.
5. Do not allow frontend/backend contract drift.
6. Do not allow subagents to modify shared contracts independently.
7. Do not claim parallel execution unless it actually happened.
8. Do not mark endpoints complete without automated test evidence.
9. Do not use mock data as proof of real functionality.
10. Do not expose secrets or sensitive healthcare data in logs.
11. Do not store object files directly in MongoDB.
12. Do not make Redis the source of truth.
13. Do not claim atomic consistency between MongoDB and Redis without implementing it.
14. Do not claim MongoDB audit records are inherently tamper-proof.
15. Do not expose private RustFS objects publicly.
16. Do not introduce unnecessary microservices.
17. Do not invent completed Google Stitch screens.
18. Do not silently change architectural decisions.
19. Document all assumptions and unresolved questions.
20. Prioritize security, correctness, integration, and demonstrable functionality over unnecessary complexity.

## FIRST TASK

Start with Phase 0 and Phase 1.

First produce:

1. Product requirements and scope.
2. Role-permission matrix.
3. Complete module inventory.
4. User journeys.
5. System architecture.
6. Database collection inventory.
7. Authentication and OAuth architecture.
8. Redis write-through architecture.
9. RustFS object-storage architecture.
10. Logging and audit architecture.
11. Docker architecture.
12. Architecture Decision Records.
13. Parallel subagent ownership plan.

Then proceed to Phase 2 and prepare the complete API contract.

**Do not create application features or start frontend/backend implementation until the API contract and shared schemas have been reviewed and approved.**

The objective is a secure, maintainable, fully documented, Dockerized healthcare marketplace with independently testable APIs and coordinated parallel development.