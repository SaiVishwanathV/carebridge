/**
 * Every error the API can return. One code has one HTTP status and one title.
 * Codes are UPPER_SNAKE_CASE, prefixed by area where the error belongs to one.
 * Keep docs/error-codes.md in step with this list.
 */
export const ERROR_CODES = {
  VALIDATION_ERROR: { status: 400, title: 'Validation Failed' },
  INVALID_JSON: { status: 400, title: 'Invalid Request Body' },

  AUTH_TOKEN_MISSING: { status: 401, title: 'Unauthorized' },
  AUTH_TOKEN_INVALID: { status: 401, title: 'Unauthorized' },
  AUTH_SESSION_REVOKED: { status: 401, title: 'Session Ended' },
  AUTH_INVALID_CREDENTIALS: { status: 401, title: 'Sign In Failed' },
  AUTH_ACCOUNT_INACTIVE: { status: 401, title: 'Account Inactive' },
  AUTH_REFRESH_TOKEN_MISSING: { status: 401, title: 'Session Ended' },
  AUTH_REFRESH_TOKEN_INVALID: { status: 401, title: 'Session Ended' },
  AUTH_REFRESH_TOKEN_EXPIRED: { status: 401, title: 'Session Expired' },
  AUTH_REFRESH_REUSE_DETECTED: { status: 401, title: 'Session Ended' },
  AUTH_OAUTH_STATE_INVALID: { status: 401, title: 'Sign In Failed' },
  AUTH_RESET_INVALID: { status: 401, title: 'Invalid Reset Code' },
  AUTH_RESET_EXPIRED: { status: 401, title: 'Reset Code Expired' },
  AUTH_VERIFICATION_INVALID: { status: 401, title: 'Invalid Verification Code' },
  AUTH_VERIFICATION_EXPIRED: { status: 401, title: 'Verification Code Expired' },

  AUTH_ACCOUNT_SUSPENDED: { status: 403, title: 'Account Suspended' },
  AUTH_ACCOUNT_DEACTIVATED: { status: 403, title: 'Account Deactivated' },
  FORBIDDEN_INSUFFICIENT_PERMISSIONS: { status: 403, title: 'Forbidden' },
  VERIFICATION_REQUIRED: { status: 403, title: 'Verification Required' },
  PAYMENT_SIGNATURE_INVALID: { status: 403, title: 'Payment Not Verified' },

  RESOURCE_NOT_FOUND: { status: 404, title: 'Not Found' },

  RESOURCE_CONFLICT: { status: 409, title: 'Conflict' },
  BOOKING_SLOT_UNAVAILABLE: { status: 409, title: 'Time Not Available' },
  INVALID_STATE_TRANSITION: { status: 409, title: 'Action Not Allowed' },
  IDEMPOTENCY_CONFLICT: { status: 409, title: 'Duplicate Request' },

  PAYLOAD_TOO_LARGE: { status: 413, title: 'Request Too Large' },
  RATE_LIMITED: { status: 429, title: 'Too Many Requests' },
  INTERNAL_SERVER_ERROR: { status: 500, title: 'Internal Server Error' },
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;
