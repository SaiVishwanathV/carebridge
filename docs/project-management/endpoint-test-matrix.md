# Endpoint Test Matrix & Tracking Table

Aligned with Part K (Sections 42–45) of `prompt.md`. Every `/api/v1` endpoint must have automated test evidence before being marked complete.

---

## 1. Test Frameworks & Categories

- **Unit & Endpoint Integration Tests:** `Vitest` + `Supertest` (with isolated MongoDB test DB, Redis mock/test instance, and RustFS test bucket).
- **API Contract & OpenAPI Conformance:** `express-openapi-validator` / `openapi-enforcer` validating request & response schemas against `docs/api/openapi.yaml`.
- **End-to-End (E2E) Tests:** `Playwright` running against the Docker Compose stack.
- **Security & Authorization Tests:** Automated RBAC matrix + ownership + token-expiry + PII-redaction assertions.

---

## 2. Standard 20-Case Endpoint Test Matrix Template

Every endpoint is evaluated against all 20 cases below. Non-applicable cases must be marked `N/A` with a documented reason (e.g., public endpoint has no auth).

| Case # | Test Case | Expected Outcome | Applicable Rule |
| :---: | :--- | :--- | :--- |
| **1** | Successful request | `200` / `201` / `204` matching OpenAPI response schema | All endpoints |
| **2** | Invalid request body | `400` RFC 9457 Problem Details | `POST`, `PUT`, `PATCH` with body |
| **3** | Missing required fields | `400` with field-level `errors[]` | `POST`, `PUT` |
| **4** | Invalid data types | `400` with type validation error | Endpoints with typed inputs |
| **5** | Invalid path parameters | `400` (malformed ObjectId / slug) | Endpoints with `:id` |
| **6** | Invalid query parameters | `400` (invalid enum, negative limit, bad cursor) | List / search endpoints |
| **7** | Missing authentication | `401 Unauthorized` | Protected endpoints |
| **8** | Invalid or expired authentication | `401 Unauthorized` | Protected endpoints |
| **9** | Insufficient permissions (RBAC) | `403 Forbidden` | Role-restricted endpoints |
| **10** | Resource ownership violation | `403 Forbidden` (e.g., Patient A accessing Patient B booking) | Owner-scoped resources |
| **11** | Resource not found | `404 Not Found` | Single-resource endpoints |
| **12** | Duplicate operation | `409 Conflict` or idempotent replay | Registration, payments, reviews |
| **13** | State / slot conflict | `409 Conflict` (e.g., double-booked slot, invalid transition) | Booking & state endpoints |
| **14** | Rate limiting | `429 Too Many Requests` + `Retry-After` | Auth, OTP, search, booking |
| **15** | Database failure | `503` / `500` RFC 9457 (no stack trace leaked) | All DB-backed endpoints |
| **16** | Cache failure (Redis down) | Graceful fallback to MongoDB (`200`) | Redis-cached read endpoints |
| **17** | External service failure | `502` / `503` graceful error (Razorpay, OIDC, RustFS) | External integration endpoints |
| **18** | Correct response schema | Passes OpenAPI 3.1 response validator | All endpoints |
| **19** | Correct HTTP status code | Matches `openapi.yaml` status code | All endpoints |
| **20** | Correct error schema | RFC 9457 (`type`, `title`, `status`, `detail`, `correlationId`) | All error responses |

---

## 3. Endpoint Completion Definition (Checklist)

An endpoint is **Complete** only when all 12 criteria are met:
1. Approved contract in `openapi.yaml` | 2. Implementation | 3. Request validation | 4. Auth checks | 5. Authorization checks | 6. Business logic | 7. DB behavior | 8. Error handling | 9. Response validation | 10. Automated tests (20-case matrix) | 11. API docs | 12. Agent 10 QA approval.

---

## 4. Endpoint Tracking Table (`/api/v1`)

Status Legend: `PENDING` | `IN_PROGRESS` | `PASSED` | `FAILED` | `APPROVED`

| ID | Method | Path | Priority | Owning Agent | Contract | Impl | Test (20-Case) | Security | Integration | QA Approval |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `EP-001` | `GET` | `/api/v1/health` | P0 | Agent 8/9 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-002` | `GET` | `/api/v1/health/detailed` | P0 | Agent 8/9 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-003` | `GET` | `/api/v1/auth/providers` | P0 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-004` | `POST` | `/api/v1/auth/register` | P0 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-005` | `POST` | `/api/v1/auth/login` | P0 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-006` | `POST` | `/api/v1/auth/refresh` | P0 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-007` | `POST` | `/api/v1/auth/logout` | P0 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-008` | `GET` | `/api/v1/auth/me` | P0 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-009` | `GET` | `/api/v1/auth/oauth/:provider/authorize` | P0/P1 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-010` | `GET` | `/api/v1/auth/oauth/:provider/callback` | P0/P1 | Agent 2 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-011` | `GET` | `/api/v1/patients/me` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-012` | `PATCH` | `/api/v1/patients/me` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-013` | `GET` | `/api/v1/patients/me/family-members` | P1 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-014` | `POST` | `/api/v1/patients/me/family-members` | P1 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-015` | `GET` | `/api/v1/nurses/me` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-016` | `PATCH` | `/api/v1/nurses/me` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-017` | `GET` | `/api/v1/nurses/me/verification` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-018` | `PUT` | `/api/v1/nurses/me/services` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-019` | `PUT` | `/api/v1/nurses/me/availability` | P1 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-020` | `GET` | `/api/v1/agencies/me` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-021` | `PATCH` | `/api/v1/agencies/me` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-022` | `GET` | `/api/v1/agencies/me/nurses` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-023` | `POST` | `/api/v1/agencies/me/nurses` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-024` | `GET` | `/api/v1/services/categories` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-025` | `GET` | `/api/v1/marketplace/providers` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-026` | `GET` | `/api/v1/marketplace/nurses/:nurseId` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-027` | `GET` | `/api/v1/marketplace/agencies/:agencyId` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-028` | `POST` | `/api/v1/documents/upload-url` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-029` | `POST` | `/api/v1/documents/confirm` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-030` | `GET` | `/api/v1/documents/:documentId/signed-url` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-031` | `POST` | `/api/v1/bookings` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-032` | `GET` | `/api/v1/bookings` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-033` | `GET` | `/api/v1/bookings/:bookingId` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-034` | `POST` | `/api/v1/bookings/:bookingId/accept` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-035` | `POST` | `/api/v1/bookings/:bookingId/reject` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-036` | `POST` | `/api/v1/bookings/:bookingId/assign-nurse` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-037` | `POST` | `/api/v1/bookings/:bookingId/start` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-038` | `POST` | `/api/v1/bookings/:bookingId/complete` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-039` | `POST` | `/api/v1/bookings/:bookingId/cancel` | P0 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-040` | `POST` | `/api/v1/payments/orders` | P1 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-041` | `POST` | `/api/v1/payments/verify` | P1 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-042` | `POST` | `/api/v1/reviews` | P1 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-043` | `GET` | `/api/v1/reviews` | P0 | Agent 4 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-044` | `GET` | `/api/v1/notifications` | P1 | Agent 5 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-045` | `GET` | `/api/v1/admin/verifications/nurses` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-046` | `POST` | `/api/v1/admin/verifications/nurses/:nurseId/decision` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-047` | `GET` | `/api/v1/admin/verifications/agencies` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-048` | `POST` | `/api/v1/admin/verifications/agencies/:agencyId/decision` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-049` | `GET` | `/api/v1/admin/bookings` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-050` | `GET` | `/api/v1/admin/users` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-051` | `GET` | `/api/v1/admin/logs` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-052` | `GET` | `/api/v1/admin/audit` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-053` | `GET` | `/api/v1/admin/audit/:eventId` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
| `EP-054` | `GET` | `/api/v1/admin/security/events` | P0 | Agent 8 | PENDING | PENDING | PENDING | PENDING | PENDING | PENDING |
