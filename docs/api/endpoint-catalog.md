# API Endpoint Catalog (`/api/v1`)

This catalog is derived directly from [`openapi.yaml`](./openapi.yaml) (OpenAPI 3.1.0). Every endpoint is mounted under `/api/v1`.

- **Total Paths**: 72
- **Total Operations**: 94
- **Modules**: 17

## Health (2 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | `getHealth` | Public | None | Standard | `120/min/ip` |
| `GET` | `/ready` | `getReadiness` | Public | None | Standard | `60/min/ip` |

## Authentication (13 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | `registerUser` | Public | None | Standard | `10/min/ip` |
| `POST` | `/auth/login` | `loginUser` | Public | None | Standard | `10/min/ip` |
| `POST` | `/auth/refresh` | `refreshAuthToken` | Public | None | Standard | `30/min/ip` |
| `POST` | `/auth/logout` | `logoutCurrentSession` | Bearer / Cookie | `auth:session:revoke_own` | Standard | `30/min/user` |
| `POST` | `/auth/logout-all` | `logoutAllSessions` | Bearer / Cookie | `auth:session:revoke_own` | Standard | `10/min/user` |
| `POST` | `/auth/verify-email` | `verifyEmail` | Public | None | Standard | `15/min/ip` |
| `POST` | `/auth/forgot-password` | `forgotPassword` | Public | None | Standard | `5/min/ip` |
| `POST` | `/auth/reset-password` | `resetPassword` | Public | None | Standard | `5/min/ip` |
| `GET` | `/auth/oauth/{provider}/authorize` | `oauthAuthorize` | Public | None | Standard | `20/min/ip` |
| `GET` | `/auth/oauth/{provider}/callback` | `oauthCallback` | Public | None | Standard | `20/min/ip` |
| `POST` | `/auth/oauth/{provider}/link` | `linkOAuthProvider` | Bearer / Cookie | `auth:oauth:link_own` | Standard | `10/min/user` |
| `GET` | `/auth/sessions` | `listAuthSessions` | Bearer / Cookie | `auth:session:read_own` | Standard | `60/min/user` |
| `DELETE` | `/auth/sessions` | `revokeAuthSession` | Bearer / Cookie | `auth:session:revoke_own` | Standard | `20/min/user` |

## Users (2 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/users/me` | `getCurrentUser` | Bearer / Cookie | `user:read_own` | Standard | `120/min/user` |
| `PATCH` | `/users/me` | `updateCurrentUser` | Bearer / Cookie | `user:update_own` | Standard | `30/min/user` |

## Patients (12 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/patients/profiles` | `listPatientProfiles` | Bearer / Cookie | `patient:profile:read_own` | Standard | `60/min/user` |
| `POST` | `/patients/profiles` | `createPatientProfile` | Bearer / Cookie | `patient:profile:create_own` | Standard | `20/min/user` |
| `GET` | `/patients/profiles/{profileId}` | `getPatientProfile` | Bearer / Cookie | `patient:profile:read_own` | Standard | `60/min/user` |
| `PATCH` | `/patients/profiles/{profileId}` | `updatePatientProfile` | Bearer / Cookie | `patient:profile:update_own` | Standard | `30/min/user` |
| `DELETE` | `/patients/profiles/{profileId}` | `deletePatientProfile` | Bearer / Cookie | `patient:profile:delete_own` | Standard | `10/min/user` |
| `GET` | `/patients/profiles/{profileId}/family-members` | `listFamilyMembers` | Bearer / Cookie | `patient:profile:read_own` | Standard | `60/min/user` |
| `POST` | `/patients/profiles/{profileId}/family-members` | `addFamilyMember` | Bearer / Cookie | `patient:profile:update_own` | Standard | `20/min/user` |
| `GET` | `/patients/addresses` | `listPatientAddresses` | Bearer / Cookie | `patient:address:read_own` | Standard | `60/min/user` |
| `POST` | `/patients/addresses` | `createPatientAddress` | Bearer / Cookie | `patient:address:create_own` | Standard | `20/min/user` |
| `GET` | `/patients/saved-nurses` | `listSavedNurses` | Bearer / Cookie | `patient:saved_nurses:read_own` | Standard | `60/min/user` |
| `POST` | `/patients/saved-nurses` | `saveNurse` | Bearer / Cookie | `patient:saved_nurses:write_own` | Standard | `30/min/user` |
| `DELETE` | `/patients/saved-nurses` | `removeSavedNurse` | Bearer / Cookie | `patient:saved_nurses:write_own` | Standard | `30/min/user` |

## Nurses (8 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/nurses/register` | `registerIndependentNurse` | Bearer / Cookie | `nurse:register` | Standard | `10/min/user` |
| `GET` | `/nurses/me` | `getMyNurseProfile` | Bearer / Cookie | `nurse:profile:read_own` | Standard | `60/min/user` |
| `PATCH` | `/nurses/me` | `updateMyNurseProfile` | Bearer / Cookie | `nurse:profile:update_own` | Standard | `20/min/user` |
| `GET` | `/nurses/me/services` | `getMyNurseServices` | Bearer / Cookie | `nurse:services:read_own` | Standard | `60/min/user` |
| `PUT` | `/nurses/me/services` | `updateMyNurseServices` | Bearer / Cookie | `nurse:services:update_own` | Standard | `20/min/user` |
| `GET` | `/nurses/me/availability` | `getMyNurseAvailability` | Bearer / Cookie | `nurse:availability:read_own` | Standard | `60/min/user` |
| `PUT` | `/nurses/me/availability` | `updateMyNurseAvailability` | Bearer / Cookie | `nurse:availability:update_own` | Standard | `20/min/user` |
| `GET` | `/nurses/{nurseId}` | `getPublicNurseProfile` | Public | None | Standard | `120/min/ip` |

## Agencies (10 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/agencies/register` | `registerAgency` | Bearer / Cookie | `agency:register` | Standard | `5/min/user` |
| `GET` | `/agencies/me` | `getMyAgency` | Bearer / Cookie | `agency:profile:read_own` | Standard | `60/min/user` |
| `PATCH` | `/agencies/me` | `updateMyAgency` | Bearer / Cookie | `agency:profile:update_own` | Standard | `20/min/user` |
| `GET` | `/agencies/me/nurses` | `listAgencyNurses` | Bearer / Cookie | `agency:nurses:read_own` | Standard | `60/min/user` |
| `POST` | `/agencies/me/nurses` | `onboardAgencyNurse` | Bearer / Cookie | `agency:nurses:write_own` | Standard | `20/min/user` |
| `GET` | `/agencies/me/staff` | `listAgencyStaff` | Bearer / Cookie | `agency:staff:read_own` | Standard | `60/min/user` |
| `POST` | `/agencies/me/staff` | `addAgencyStaff` | Bearer / Cookie | `agency:staff:write_own` | Standard | `15/min/user` |
| `GET` | `/agencies/me/services` | `getMyAgencyServices` | Bearer / Cookie | `agency:services:read_own` | Standard | `60/min/user` |
| `PUT` | `/agencies/me/services` | `updateMyAgencyServices` | Bearer / Cookie | `agency:services:update_own` | Standard | `20/min/user` |
| `GET` | `/agencies/{agencyId}` | `getPublicAgencyProfile` | Public | None | Standard | `120/min/ip` |

## Services (4 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/services/categories` | `listServiceCategories` | Public | None | Standard | `120/min/ip` |
| `POST` | `/services/categories` | `createServiceCategory` | Bearer / Cookie | `service:category:write` | Standard | `20/min/user` |
| `GET` | `/services/categories/{categoryId}` | `getServiceCategory` | Public | None | Standard | `120/min/ip` |
| `PATCH` | `/services/categories/{categoryId}` | `updateServiceCategory` | Bearer / Cookie | `service:category:write` | Standard | `20/min/user` |

## Marketplace (2 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/marketplace/providers` | `searchMarketplaceProviders` | Public | None | Standard | `90/min/ip` |
| `GET` | `/marketplace/compare` | `compareMarketplaceProviders` | Public | None | Standard | `60/min/ip` |

## Bookings (10 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/bookings` | `listBookings` | Bearer / Cookie | `booking:read_own` | Standard | `60/min/user` |
| `POST` | `/bookings` | `createBooking` | Bearer / Cookie | `booking:create` | `Idempotency-Key` (Required) | `15/min/user` |
| `GET` | `/bookings/{bookingId}` | `getBookingById` | Bearer / Cookie | `booking:read_own` | Standard | `60/min/user` |
| `POST` | `/bookings/{bookingId}/accept` | `acceptBooking` | Bearer / Cookie | `booking:respond` | `Idempotency-Key` (Required) | `30/min/user` |
| `POST` | `/bookings/{bookingId}/reject` | `rejectBooking` | Bearer / Cookie | `booking:respond` | Standard | `30/min/user` |
| `POST` | `/bookings/{bookingId}/assign` | `assignAgencyNurseToBooking` | Bearer / Cookie | `booking:assign_nurse` | Standard | `30/min/user` |
| `POST` | `/bookings/{bookingId}/reschedule` | `rescheduleBooking` | Bearer / Cookie | `booking:reschedule` | Standard | `15/min/user` |
| `POST` | `/bookings/{bookingId}/cancel` | `cancelBooking` | Bearer / Cookie | `booking:cancel` | `Idempotency-Key` (Required) | `15/min/user` |
| `POST` | `/bookings/{bookingId}/start` | `startBookingService` | Bearer / Cookie | `booking:execute` | Standard | `30/min/user` |
| `POST` | `/bookings/{bookingId}/complete` | `completeBookingService` | Bearer / Cookie | `booking:execute` | Standard | `30/min/user` |

## Payments (5 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/payments/orders` | `createPaymentOrder` | Bearer / Cookie | `payment:create` | `Idempotency-Key` (Required) | `10/min/user` |
| `POST` | `/payments/verify` | `verifyPaymentSignature` | Bearer / Cookie | `payment:create` | `Idempotency-Key` (Required) | `15/min/user` |
| `POST` | `/payments/{paymentId}/refund` | `refundPayment` | Bearer / Cookie | `payment:refund` | `Idempotency-Key` (Required) | `10/min/user` |
| `GET` | `/payments/transactions` | `listPaymentTransactions` | Bearer / Cookie | `payment:read_own` | Standard | `60/min/user` |
| `GET` | `/payments/payouts` | `listProviderPayouts` | Bearer / Cookie | `payment:payout:read_own` | Standard | `60/min/user` |

## Reviews (3 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/reviews` | `listReviews` | Public | None | Standard | `90/min/ip` |
| `POST` | `/reviews` | `createReview` | Bearer / Cookie | `review:create` | Standard | `10/min/user` |
| `POST` | `/reviews/{reviewId}/report` | `reportReview` | Bearer / Cookie | `review:report` | Standard | `10/min/user` |

## Notifications (2 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | `listNotifications` | Bearer / Cookie | `notification:read_own` | Standard | `60/min/user` |
| `PATCH` | `/notifications/{notificationId}/read` | `markNotificationRead` | Bearer / Cookie | `notification:update_own` | Standard | `60/min/user` |

## Documents (4 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/documents/presign-upload` | `presignDocumentUpload` | Bearer / Cookie | `document:upload` | Standard | `20/min/user` |
| `GET` | `/documents` | `listDocuments` | Bearer / Cookie | `document:read_own` | Standard | `60/min/user` |
| `POST` | `/documents` | `confirmDocumentUpload` | Bearer / Cookie | `document:upload` | `Idempotency-Key` (Required) | `20/min/user` |
| `GET` | `/documents/{documentId}/download-url` | `getDocumentDownloadUrl` | Bearer / Cookie | `document:read_own` | Standard | `30/min/user` |

## Administration (10 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/admin/dashboard` | `getAdminDashboard` | Bearer / Cookie | `admin:dashboard:read` | Standard | `60/min/user` |
| `GET` | `/admin/users` | `adminListUsers` | Bearer / Cookie | `admin:users:read` | Standard | `60/min/user` |
| `PATCH` | `/admin/users/{userId}/status` | `adminUpdateUserStatus` | Bearer / Cookie | `admin:users:write` | Standard | `20/min/user` |
| `POST` | `/admin/verifications/nurses/{nurseId}` | `adminVerifyNurse` | Bearer / Cookie | `admin:verifications:write` | Standard | `30/min/user` |
| `POST` | `/admin/verifications/agencies/{agencyId}` | `adminVerifyAgency` | Bearer / Cookie | `admin:verifications:write` | Standard | `30/min/user` |
| `GET` | `/admin/bookings` | `adminListBookings` | Bearer / Cookie | `admin:bookings:read` | Standard | `60/min/user` |
| `GET` | `/admin/complaints` | `adminListComplaints` | Bearer / Cookie | `admin:complaints:read` | Standard | `60/min/user` |
| `PATCH` | `/admin/reviews/{reviewId}/moderate` | `adminModerateReview` | Bearer / Cookie | `admin:reviews:moderate` | Standard | `30/min/user` |
| `GET` | `/admin/settings` | `adminGetPlatformSettings` | Bearer / Cookie | `admin:settings:read` | Standard | `60/min/user` |
| `PATCH` | `/admin/settings` | `adminUpdatePlatformSettings` | Bearer / Cookie | `admin:settings:write` | Standard | `10/min/user` |

## Logging (2 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/ops/logs` | `queryOperationalLogs` | Bearer / Cookie | `ops:logs:read` | Standard | `30/min/user` |
| `GET` | `/ops/metrics` | `getOperationalMetrics` | Bearer / Cookie | `ops:metrics:read` | Standard | `30/min/user` |

## Auditing (3 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/audit/events` | `listAuditEvents` | Bearer / Cookie | `audit:events:read` | Standard | `30/min/user` |
| `GET` | `/audit/events/{eventId}` | `getAuditEventById` | Bearer / Cookie | `audit:events:read` | Standard | `60/min/user` |
| `POST` | `/audit/export` | `exportAuditEvents` | Bearer / Cookie | `audit:events:export` | Standard | `5/min/user` |

## Reporting (2 operations)

| Method | Path (`/api/v1/...`) | `operationId` | Auth | Required Permissions | Idempotency | Rate Limit |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/reports/financial` | `getFinancialReport` | Bearer / Cookie | `report:financial:read` | Standard | `20/min/user` |
| `GET` | `/reports/agency` | `getAgencyReport` | Bearer / Cookie | `report:agency:read_own` | Standard | `20/min/user` |
