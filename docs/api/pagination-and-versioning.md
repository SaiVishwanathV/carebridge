# Pagination, Filtering, Sorting, Versioning, File Uploads & Idempotency

This document defines the cross-cutting API conventions enforced across all `/api/v1` endpoints.

---

## 1. Response Envelope Convention

1. **Single Resource Endpoints** (`GET /users/me`, `POST /bookings`, `GET /bookings/{bookingId}`, etc.) return a consistent envelope:
   ```json
   {
     "data": { ... },
     "meta": {
       "requestId": "req_01JFC8Z2K9M4P7Q3R8S1T2V4W5",
       "timestamp": "2026-12-16T19:15:00.000Z"
     }
   }
   ```
2. **Collection / List Endpoints** (`GET /marketplace/providers`, `GET /bookings`, `GET /audit/events`, etc.) return a paginated envelope:
   ```json
   {
     "data": [ ... ],
     "pagination": {
       "nextCursor": "eyJpZCI6IjY3NWY...",
       "prevCursor": null,
       "hasMore": true,
       "limit": 20,
       "totalCount": 142
     },
     "meta": {
       "requestId": "req_01JFC8Z2K9M4P7Q3R8S1T2V4W5",
       "timestamp": "2026-12-16T19:15:00.000Z"
     }
   }
   ```
   - `totalCount` is optional for high-cardinality collections (`ops/logs`, `audit/events`) where `estimatedDocumentCount` or omission avoids expensive scans.
3. **Health Endpoints** (`GET /health`, `GET /ready`) return flat status objects directly (`{ "status": "ok", ... }`) without the `data` wrapper for standard load-balancer compatibility.

---

## 2. Cursor-Based Pagination Contract

All list endpoints use **opaque cursor-based pagination** to guarantee stable ordering under concurrent writes and avoid deep-skip performance degradation in MongoDB.

### Query Parameters

| Parameter | Type | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- |
| `cursor` | `string` | `null` | Base64url-encoded opaque token | Opaque cursor returned by the previous page's `pagination.nextCursor` or `prevCursor`. |
| `limit` | `integer` | `20` | `1 <= limit <= 100` | Maximum number of items to return per page. |

### Cursor Encoding Rules
- Cursors are **opaque to clients**; clients must never construct or parse them.
- Internally, cursors encode `{ sortField, sortValue, _id }` in base64url JSON and are HMAC-signed or validated against the active sort key.
- Passing a malformed or tampered `cursor` returns `400 Bad Request` (`VALIDATION_ERROR`).

---

## 3. Filtering & Sorting Conventions

### Filtering
- Filters are passed as explicit, typed query parameters defined in `openapi.yaml` (e.g., `status=CONFIRMED`, `specialization=elderly_care`, `minRating=4.0`, `city=Bengaluru`, `from=2026-12-01T00:00:00Z`, `to=2026-12-31T23:59:59Z`).
- Multi-value filters use comma-separated values or repeated keys depending on OpenAPI `explode: false` (comma-separated, e.g. `status=PENDING,CONFIRMED`).
- Free-text search uses `q` (sanitized and bounded to 100 characters; never raw Mongo `$regex` injection).

### Sorting
- Sorting uses a single `sort` query parameter with a leading `-` for descending order:
  - `sort=-createdAt` (descending by `createdAt`, default for most collections)
  - `sort=hourlyRate` (ascending by `hourlyRate`)
- Allowed `sort` values are strictly enumerated per endpoint in `openapi.yaml` (e.g., `rating`, `-rating`, `hourlyRate`, `-hourlyRate`, `-createdAt`). Unsupported sort fields return `400 Bad Request`.

---

## 4. API Versioning Policy (`/api/v1`)

1. **URI Path Versioning**: All endpoints are prefixed with `/api/v1`.
2. **Additive (Non-Breaking) Changes** are released within `/api/v1`:
   - Adding new optional request fields.
   - Adding new response fields (clients must ignore unknown properties).
   - Adding new endpoints or new optional query parameters.
   - Adding new enum values where documented as extensible.
3. **Breaking Changes** require a new major version (`/api/v2`):
   - Removing or renaming a field, endpoint, or query parameter.
   - Changing a field's type or making an optional request field required.
   - Changing HTTP status codes or error `code` semantics.
4. **Deprecation**: Deprecated endpoints or fields are marked `deprecated: true` in `openapi.yaml` and emit `Deprecation: true` and `Sunset: <HTTP-date>` response headers at least 90 days before removal.

---

## 5. File-Upload Presigned URL Workflow (RustFS / S3-Compatible)

Files never pass through the Node.js/Express application server. All uploads and downloads use time-limited presigned URLs backed by **RustFS**:

```
Client                    API (/api/v1/documents)              RustFS (S3)
  │                                  │                              │
  ├── 1. POST /documents/presign-upload ──▶│                        │
  │   (fileName, mimeType, size,     │  Validate MIME, size,        │
  │    documentType, ownerContext)   │  generate objectKey +        │
  │◀── { uploadUrl, objectKey,       │  presigned PUT URL (5 min)   │
  │      expiresAt, requiredHeaders }│                              │
  │                                  │                              │
  ├── 2. HTTP PUT <uploadUrl> ─────────────────────────────────────▶│
  │   (binary body + Content-Type)   │                              │
  │◀── 200 OK ──────────────────────────────────────────────────────┤
  │                                  │                              │
  ├── 3. POST /documents ───────────▶│                              │
  │   (objectKey, documentType,      │  Verify object exists in     │
  │    metadata)                     │  RustFS (HEAD), save DB doc  │
  │◀── 201 Created { data: Document }│                              │
```

### Security Constraints
- **Allowed MIME types**: `application/pdf`, `image/jpeg`, `image/png`, `image/webp`.
- **Max File Size**: `10 MB` (`10485760` bytes) for medical/credential documents; `5 MB` for avatars.
- **Presigned PUT Expiry**: `300` seconds (5 minutes).
- **Presigned GET Expiry** (`GET /documents/{documentId}/download-url`): `120` seconds (2 minutes), issued only after RBAC + ownership verification.
- **Private Buckets**: All document buckets are private; public anonymous access is disabled.

---

## 6. Idempotency Specification (`Idempotency-Key`)

Mutating operations that create financial obligations, state transitions, or external side effects require or support the `Idempotency-Key` HTTP header.

### Header Format
- `Idempotency-Key: <UUIDv4 or client-generated unique key, 16..128 chars>`

### Required Endpoints
- `POST /bookings`
- `POST /payments/orders`
- `POST /payments/verify`
- `POST /payments/{paymentId}/refund`
- `POST /bookings/{bookingId}/accept`
- `POST /bookings/{bookingId}/cancel`
- `POST /documents`

### Server Behavior (Redis-Backed)
1. **Key Scoping**: Stored in Redis as `idem:{userId}:{method}:{path}:{idempotencyKey}` with a **24-hour TTL**.
2. **Payload Fingerprinting**: A SHA-256 hash of the canonical request body is stored alongside the key.
3. **Replay**: If the same key + same payload hash is received after completion, the server returns the cached status code and response body with header `Idempotency-Replayed: true`.
4. **Conflict (`409 IDEMPOTENCY_CONFLICT`)**:
   - Same `Idempotency-Key` reused with a **different** request payload.
   - A concurrent request with the same `Idempotency-Key` is still in-flight (returns `409` with `Retry-After: 2`).
5. **5xx Errors**: Transient `5xx` responses are **not** cached so clients can safely retry with the same `Idempotency-Key`.
