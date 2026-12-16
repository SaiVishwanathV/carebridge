# Observability & Audit Architecture — Home Healthcare Nurse Marketplace

## 1. Strict Separation: Operational Logging vs. Business Auditing

The platform maintains **two completely separate systems** with distinct schemas, storage, retention, and dashboards:

| Dimension | Operational Logging System | Business Audit System |
| :--- | :--- | :--- |
| **Purpose** | Debugging, latency, error rates, infrastructure health | Compliance, accountability, security forensics, non-repudiation |
| **Stack** | Pino JSON -> Grafana Alloy -> Loki -> Grafana | Backend `AuditService` -> MongoDB `AuditEvent` (+ RustFS archives) -> Admin Audit UI |
| **Audience** | DevOps / Platform Engineering / On-call | `SECURITY_AUDIT_ADMIN`, `PLATFORM_ADMIN` (scoped) |
| **Data Sensitivity** | Strictly redacted; zero PHI/PII/secrets | Minimal necessary before/after metadata; zero raw medical records |

---

## 2. Operational Logging & Telemetry

### 2.1 Structured Logging (Pino + OpenTelemetry)
- **Logger**: `pino` emitting single-line JSON to `stdout` (collected by Grafana Alloy from Docker container logs).
- **Correlation & Tracing**:
  - Every HTTP request receives or propagates `X-Request-Id` (`requestId`).
  - OpenTelemetry (`@opentelemetry/sdk-node`) instruments Express, Mongoose, and Redis, injecting `traceId` and `spanId` into every Pino log line.
- **Mandatory Redaction Rules**:
  - Pino `redact` configuration strips: `*.password`, `*.passwordHash`, `*.token`, `*.accessToken`, `*.refreshToken`, `*.secret`, `req.headers.authorization`, `req.headers.cookie`, `*.medicalNotes`, `*.cardNumber`, `*.cvv`.
  - Never log raw OAuth codes, Razorpay secrets, or full patient addresses.

### 2.2 Grafana + Loki + Grafana Alloy Stack
- **Grafana Alloy**: Scrapes Docker container logs (`stdout`/`stderr`), collects OTel metrics/traces, and pushes logs to Loki.
- **Loki**: Stores indexed log labels (`service`, `env`, `level`, `module`) for fast time-range queries.
- **Grafana Operational Dashboard**:
  - **Panels**: Total requests, RPM, p50/p95/p99 API latency, error rates (4xx/5xx), HTTP status distribution, backend exceptions, auth failure spikes, failed background/outbox tasks, MongoDB/Redis/RustFS health, container CPU/memory, recent critical events.
  - **Filters**: Time range, log level, service, module, endpoint, `requestId`, `traceId`, HTTP status, error category.

---

## 3. Business Audit System

### 3.1 Captured Audit Events
Security-sensitive and business-critical actions emit an `AuditEvent`:
- **Auth & Identity**: Registration, login, logout, failed login, OAuth account link/unlink, password change/reset, refresh-token reuse detection.
- **Access & Admin**: Role/permission changes, account suspension/reactivation, security-policy changes, audit report exports, sensitive audit log views.
- **Provider & Docs**: Nurse/agency verification approval/rejection, document upload, document download/access.
- **Marketplace & Finance**: Booking creation/acceptance/rejection/cancellation, nurse assignment, medical-information access, payment confirmation, refund initiation, payout actions.

### 3.2 `AuditEvent` Schema
```typescript
interface AuditEvent {
  eventId: string;           // UUIDv7
  eventType: string;         // e.g., "BOOKING_ACCEPTED", "NURSE_VERIFIED"
  actorId: string | null;    // User ID (null for anonymous/system)
  actorRole: string;         // Role at time of action
  organizationId?: string;   // Agency ID if applicable
  action: string;            // Verb: CREATE, UPDATE, VERIFY, ACCESS, REVOKE
  resourceType: string;      // e.g., "Booking", "NurseProfile", "FileObject"
  resourceId: string;
  timestamp: Date;           // UTC ISO-8601
  outcome: "SUCCESS" | "FAILURE" | "DENIED";
  requestId: string;
  traceId?: string;
  sourceContext: {
    ipHash?: string;         // Salted/truncated or masked IP where policy requires
    userAgent?: string;
    channel: "WEB" | "API" | "SYSTEM";
  };
  changes?: {
    before?: Record<string, unknown>; // Minimal diff only, redacted
    after?: Record<string, unknown>;
  };
  reason?: string;
  integrity: {
    sequenceNumber: number;
    prevHash: string;        // SHA-256 of previous event
    entryHash: string;       // SHA-256(canonical event payload + prevHash)
  };
}
```

---

## 4. Audit Integrity & Limitations

> **Explicit Architectural Truth**: A standard MongoDB collection is **NOT inherently immutable or tamper-proof**. Anyone with administrative database credentials (`dbAdmin` / root) or host filesystem access could modify or delete documents.

To establish **tamper-evidence** and defense-in-depth:
1. **Append-Only Application Model**: `AuditRepository` exposes only `insert` and `find` methods—no `update` or `delete` methods exist in application code.
2. **Restrictive Database Permissions**: The backend application's MongoDB user is granted `insert` and `find` only on the `auditevents` collection (no `update` or `remove` privileges).
3. **Hash-Chaining**: Each `AuditEvent` computes `entryHash = SHA256(canonicalPayload + prevHash)`, linking it to the preceding event. Any retroactive edit or deletion breaks the chain.
4. **Periodic Signed Checkpoints & Archival**: A scheduled job periodically computes a signed Merkle/chain checkpoint (`AuditCheckpoint`, signed with an HMAC/asymmetric key stored outside MongoDB) and archives sealed batches to RustFS (`hc-audit-archives`).

---

## 5. Audit Dashboard

Dedicated frontend views (restricted to `SECURITY_AUDIT_ADMIN` and authorized `PLATFORM_ADMIN` permissions):
- Audit overview & recent events feed.
- Search by actor ID, resource type/ID, event type, date range, and outcome (`SUCCESS` / `FAILURE` / `DENIED`).
- Detailed event inspection with minimal before/after diff and correlation (`requestId` / `traceId`) links.
- Dedicated tabs for Administrative Activity and Security Activity.
- Authorized audit report export (which itself emits an `AUDIT_REPORT_EXPORTED` event).
