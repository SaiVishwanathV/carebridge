# CareBridge functional requirements (as implemented)

Written from the code on 2026-12-17. P0 is release-blocking, P1 important, P2 minor. Coverage is in [traceability-matrix.md](traceability-matrix.md).

## Authentication and sessions

| ID | The system shall | Priority |
| --- | --- | --- |
| FR-AUTH-01 | Register as patient, independent nurse or agency owner with a unique username and email | P0 |
| FR-AUTH-02 | Sign in with email or username and password, and route to the role dashboard | P0 |
| FR-AUTH-03 | Verify email by 6-digit code or link (valid 24 hours), with resend | P1 |
| FR-AUTH-04 | Reset password by code or link (valid 15 minutes); a reset ends all sessions | P0 |
| FR-AUTH-05 | Keep sessions with a 15-minute access token and a rotating 7-day refresh cookie; token reuse revokes the session | P0 |
| FR-AUTH-06 | Sign out, list sessions, and revoke one or all (list and revoke are API only) | P0 |
| FR-AUTH-07 | Read and update own name and phone (API only) | P2 |

## Security

| ID | The system shall | Priority |
| --- | --- | --- |
| FR-SEC-01 | Restrict every page and endpoint by role and record ownership | P0 |
| FR-SEC-02 | Throttle failed sign-ins, request bursts and code guessing | P0 |
| FR-SEC-03 | Serve over HTTPS with security headers, private data stores and no public default credentials | P0 |

## Profiles and verification

| ID | The system shall | Priority |
| --- | --- | --- |
| FR-NUR-01 | Nurse edits registration, council, experience, city, specialties, rates and availability | P0 |
| FR-NUR-02 | Nurse enables service categories | P0 |
| FR-NUR-03 | Nurse uploads credentials (PDF, JPG, PNG) to private storage; upload submits the profile for review | P0 |
| FR-AGY-01 | Agency owner completes the agency profile; saving submits it for review | P0 |
| FR-AGY-02 | Agency adds roster nurses, who receive a one-time temporary password | P0 |
| FR-PAT-01 | Patient keeps one profile with address, emergency contact, allergies and family members (API only) | P1 |

## Marketplace and catalog

| ID | The system shall | Priority |
| --- | --- | --- |
| FR-MKT-01 | Anyone can browse verified providers only, and filter by city, specialty and service | P0 |
| FR-MKT-02 | Provider profile shows rates, specialties and a masked licence number | P0 |
| FR-SVC-01 | Admin creates, edits and deactivates service categories (API only) | P1 |

## Booking and payment

| ID | The system shall | Priority |
| --- | --- | --- |
| FR-BOOK-01 | Patient books a verified provider with service, start time, duration (1–24 hours), address and recipient | P0 |
| FR-BOOK-02 | Server prices the booking: hourly rate × hours plus a 10% platform fee; category base price if no rate | P0 |
| FR-BOOK-03 | Provider accepts or rejects a REQUESTED booking | P0 |
| FR-BOOK-04 | Agency assigns a verified, free roster nurse to an ACCEPTED booking | P0 |
| FR-BOOK-05 | A visit moves to IN_PROGRESS only after payment, then to COMPLETED | P0 |
| FR-BOOK-06 | Patient or provider cancels before the visit starts; a paid booking is marked REFUNDED | P0 |
| FR-BOOK-07 | Block overlapping bookings for the same nurse, and past start times | P0 |
| FR-PAY-01 | Patient pays through a simulated Razorpay step labelled test mode | P0 |

## Administration

| ID | The system shall | Priority |
| --- | --- | --- |
| FR-ADM-01 | Admin dashboard shows pending verifications, active bookings and alerts | P0 |
| FR-ADM-02 | Admin approves or rejects nurses and agencies | P0 |
| FR-ADM-03 | Admin monitors all bookings and their timelines | P0 |
| FR-ADM-04 | Admin suspends and reactivates users; suspension ends sessions | P0 |
| FR-ADM-05 | Admin views hash-chained audit events, redacted logs and security events | P0 |
| FR-ADM-06 | Health and readiness report MongoDB, Redis and RustFS | P1 |

## Planned in product docs but not built

Not covered by the test cases: working Google or Apple sign-in, reviews and ratings entry, notifications, disputes, rescheduling, invoices, a provider comparison screen (API only), agency staff invitations, credential expiry tracking, finance and audit admin accounts, and audit export.
