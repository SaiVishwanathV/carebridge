# Security Architecture — Home Healthcare Nurse Marketplace

## 1. Threat Model (OWASP-Aligned)

Given the platform's handling of **Personally Identifiable Information (PII)**, **Protected Health Information (PHI)** (care notes, patient attachments), **professional credentials**, and **financial transactions**, the security architecture addresses the OWASP Top 10 & OWASP API Security Top 10:

| Threat Category | Primary Risks in Marketplace | Mitigations |
| :--- | :--- | :--- |
| **API1: Broken Object Level Authorization (BOLA)** | Patient A viewing Patient B's booking/medical notes; Nurse A viewing another nurse's documents | Mandatory resource ownership & agency boundary checks in backend services on every query/mutation |
| **API2: Broken Authentication** | Brute-force, credential stuffing, token theft, OAuth CSRF/account takeover | Argon2id, Redis throttling, PKCE+state+nonce, in-memory 15m JWT, HttpOnly rotating refresh cookies with reuse detection |
| **API3: Broken Object Property Level Authorization** | Mass assignment (e.g., setting `role: "PLATFORM_ADMIN"` or `verificationStatus: "APPROVED"`) | Strict Zod/OpenAPI request schemas (`additionalProperties: false`) and explicit DTO field mapping |
| **API5: Broken Function Level Authorization** | Standard user invoking `/admin/*` or agency endpoints | Independent permission-based middleware (`requirePermission(...)`) + admin separation |
| **Injection (NoSQL / XSS)** | MongoDB operator injection (`$ne`, `$gt`), stored XSS in nurse bios/reviews | Zod type coercion/validation, Mongoose parameterized queries, React auto-escaping, strict CSP |
| **SSRF / Unsafe File Uploads** | Malicious payloads, polyglot files, path traversal in RustFS uploads | Magic-byte signature validation, MIME/extension allowlist, UUID object keys, private buckets, scanner hook |

---

## 2. Authorization Architecture (RBAC + Ownership + Org Boundaries)

Authorization is **never** delegated to frontend UI hiding; every protected backend endpoint enforces three layers:

1. **Role-Based Access Control (RBAC)**:
   - Roles (`PATIENT`, `CAREGIVER`, `INDEPENDENT_NURSE`, `AGENCY_OWNER`, `AGENCY_STAFF`, `PLATFORM_ADMIN`, `FINANCE_OPS_ADMIN`, `SECURITY_AUDIT_ADMIN`) map to granular permissions (e.g., `booking:create`, `nurse:verify`, `audit:read`).
   - Roles and permissions are defined independently; a role does not automatically grant access to every resource.
2. **Resource-Level Ownership**:
   - Services verify `resource.patientId === actor.userId` or `resource.assignedNurseId === actor.nurseId` (or authorized caregiver relationship).
3. **Organization-Level Boundaries**:
   - Agency owners and staff are scoped to `actor.agencyId === resource.agencyId`. Cross-agency reads/mutations are denied with `403 Forbidden` (or `404` where existence disclosure is sensitive).
4. **Administrative Permission Separation**:
   - `FINANCE_OPS_ADMIN` cannot alter security policies or view raw audit logs reserved for `SECURITY_AUDIT_ADMIN`, and vice versa.

---

## 3. Web & API Transport Security

### 3.1 CSRF Protection
- Access tokens are sent via `Authorization: Bearer <token>` header (immune to CSRF).
- Cookie-backed endpoints (`/auth/refresh`, `/auth/logout`) use:
  - `SameSite=Lax` (or `Strict`) `HttpOnly` `Secure` cookies.
  - Strict `Origin` / `Referer` validation against the allowlisted frontend origin.
  - Custom anti-CSRF header (`X-Requested-With` / double-submit token) on state-changing cookie endpoints.

### 3.2 CORS Policy
- Explicit origin allowlist configured via `CORS_ALLOWED_ORIGINS` (never `*` with `credentials: true`).
- Restricted methods (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `OPTIONS`) and explicit allowed headers (`Authorization`, `Content-Type`, `X-Request-Id`, `Idempotency-Key`).

### 3.3 Security Headers (Helmet & Nginx)
- `Strict-Transport-Security`: `max-age=31536000; includeSubDomains` (HTTPS environments).
- `Content-Security-Policy`: Restricts scripts/styles/frames; `connect-src` limited to API, Socket.IO, Google Maps, Razorpay, and presigned RustFS origins.
- `X-Content-Type-Options`: `nosniff`.
- `Referrer-Policy`: `strict-origin-when-cross-origin`.
- `X-Frame-Options`: `DENY`.

### 3.4 Rate Limiting
- Redis-backed sliding-window rate limiters:
  - **Global API**: e.g., 100 req/min per IP.
  - **Auth endpoints**: e.g., 10–20 req/15 min per IP + per-account backoff.
  - **File upload / presign endpoints**: e.g., 20 req/10 min per user.
  - **Search endpoints**: e.g., 60 req/min per IP/user.

---

## 4. Data Privacy & PII/PHI Redaction

- **Classification**:
  - *Public*: Service categories, verified nurse public summaries.
  - *Confidential PII*: Emails, phone numbers, home addresses, government IDs.
  - *Restricted PHI*: Patient care notes, medical attachments.
- **Redaction Rules**:
  - Pino logger redacts `password`, `token`, `accessToken`, `refreshToken`, `authorization`, `cookie`, `secret`, `medicalNotes`, `aadhaar`, `pan`, `card` paths automatically.
  - Error responses return standardized `{ code, message, requestId }` without stack traces or internal DB details.
  - Audit events store minimal before/after metadata and **never** copy full medical records or identity documents.
- **Encryption**:
  - In transit: TLS 1.2+ terminated at Nginx in production-like deployments; internal Docker network isolation.
  - At rest: MongoDB/RustFS volume encryption at host/storage layer; sensitive tokens hashed (SHA-256) or Argon2id-hashed before storage.

---

## 5. Dependency, Secret & Container Security

- **Secrets Management**: Zero secrets committed to Git; `.env.example` provides placeholders; production secrets injected via environment/secret manager.
- **Dependency Scanning**: `npm audit --audit-level=high` and lockfile (`package-lock.json`) verification in CI; automated container image scanning (e.g., Trivy).
- **Container Hardening**:
  - Multi-stage Docker builds (no devDependencies or source TypeScript in runtime images).
  - Pinned base image versions and infrastructure tags.
  - Non-root execution (`USER node` / unprivileged Nginx user).
  - Internal infrastructure ports (MongoDB `27017`, Redis `6379`, RustFS `9000`) bound only to the private Docker network in production-like Compose.
