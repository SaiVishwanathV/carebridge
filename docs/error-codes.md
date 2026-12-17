# CareBridge API error codes

Every error is an RFC 9457 `application/problem+json` body with `code`, `status`, `title`, `detail` and `requestId`.
Clients should branch on `code`; `detail` is for people and may change.
The source of truth is `backend/src/common/errorCodes.ts`.

| Code | HTTP | Title |
| --- | --- | --- |
| `VALIDATION_ERROR` | 400 | Validation Failed |
| `INVALID_JSON` | 400 | Invalid Request Body |
| `AUTH_TOKEN_MISSING` | 401 | Unauthorized |
| `AUTH_TOKEN_INVALID` | 401 | Unauthorized |
| `AUTH_SESSION_REVOKED` | 401 | Session Ended |
| `AUTH_INVALID_CREDENTIALS` | 401 | Sign In Failed |
| `AUTH_ACCOUNT_INACTIVE` | 401 | Account Inactive |
| `AUTH_REFRESH_TOKEN_MISSING` | 401 | Session Ended |
| `AUTH_REFRESH_TOKEN_INVALID` | 401 | Session Ended |
| `AUTH_REFRESH_TOKEN_EXPIRED` | 401 | Session Expired |
| `AUTH_REFRESH_REUSE_DETECTED` | 401 | Session Ended |
| `AUTH_OAUTH_STATE_INVALID` | 401 | Sign In Failed |
| `AUTH_RESET_INVALID` | 401 | Invalid Reset Code |
| `AUTH_RESET_EXPIRED` | 401 | Reset Code Expired |
| `AUTH_VERIFICATION_INVALID` | 401 | Invalid Verification Code |
| `AUTH_VERIFICATION_EXPIRED` | 401 | Verification Code Expired |
| `AUTH_ACCOUNT_SUSPENDED` | 403 | Account Suspended |
| `AUTH_ACCOUNT_DEACTIVATED` | 403 | Account Deactivated |
| `FORBIDDEN_INSUFFICIENT_PERMISSIONS` | 403 | Forbidden |
| `VERIFICATION_REQUIRED` | 403 | Verification Required |
| `PAYMENT_SIGNATURE_INVALID` | 403 | Payment Not Verified |
| `RESOURCE_NOT_FOUND` | 404 | Not Found |
| `RESOURCE_CONFLICT` | 409 | Conflict |
| `BOOKING_SLOT_UNAVAILABLE` | 409 | Time Not Available |
| `INVALID_STATE_TRANSITION` | 409 | Action Not Allowed |
| `IDEMPOTENCY_CONFLICT` | 409 | Duplicate Request |
| `PAYLOAD_TOO_LARGE` | 413 | Request Too Large |
| `RATE_LIMITED` | 429 | Too Many Requests |
| `INTERNAL_SERVER_ERROR` | 500 | Internal Server Error |
