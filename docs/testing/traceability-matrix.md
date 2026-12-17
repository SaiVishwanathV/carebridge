# CareBridge traceability matrix

33 requirements, 52 test cases; every requirement has at least one case. Result: PASS, FAIL or BLOCKED.

Last automated run: 2026-12-17, Rigel project `rigel/`, API level, against a local copy of the current working tree (TC-SEC-01 and TC-SEC-02 against the public site). PASS does not cover the browser screens.

## Requirement to test case

| Requirement | Description | Priority | Test cases | Status |
| --- | --- | --- | --- | --- |
| FR-AUTH-01 | Register as patient, independent nurse or agency owner with a unique username and email | P0 | [TC-AUTH-01](test-cases.md#tc-auth-01), [TC-AUTH-02](test-cases.md#tc-auth-02), [TC-AUTH-03](test-cases.md#tc-auth-03) | PASS |
| FR-AUTH-02 | Sign in with email or username and password, and route to the role dashboard | P0 | [TC-AUTH-06](test-cases.md#tc-auth-06), [TC-AUTH-07](test-cases.md#tc-auth-07) | PASS |
| FR-AUTH-03 | Verify email by 6-digit code or link (valid 24 hours), with resend | P1 | [TC-AUTH-04](test-cases.md#tc-auth-04), [TC-AUTH-05](test-cases.md#tc-auth-05), [TC-AUTH-15](test-cases.md#tc-auth-15) | PASS |
| FR-AUTH-04 | Reset password by code or link (valid 15 minutes); a reset ends all sessions | P0 | [TC-AUTH-13](test-cases.md#tc-auth-13), [TC-AUTH-14](test-cases.md#tc-auth-14) | PASS |
| FR-AUTH-05 | Keep sessions with a 15-minute access token and a rotating 7-day refresh cookie; token reuse revokes the session | P0 | [TC-AUTH-09](test-cases.md#tc-auth-09), [TC-AUTH-10](test-cases.md#tc-auth-10) | PASS |
| FR-AUTH-06 | Sign out, list sessions, and revoke one or all (list and revoke are API only) | P0 | [TC-AUTH-08](test-cases.md#tc-auth-08), [TC-AUTH-11](test-cases.md#tc-auth-11), [TC-AUTH-13](test-cases.md#tc-auth-13) | PASS |
| FR-AUTH-07 | Read and update own name and phone (API only) | P2 | [TC-AUTH-12](test-cases.md#tc-auth-12) | PASS |
| FR-SEC-01 | Restrict every page and endpoint by role and record ownership | P0 | [TC-NUR-03](test-cases.md#tc-nur-03), [TC-NUR-04](test-cases.md#tc-nur-04), [TC-SEC-04](test-cases.md#tc-sec-04) | FAIL |
| FR-SEC-02 | Throttle failed sign-ins, request bursts and code guessing | P0 | [TC-AUTH-07](test-cases.md#tc-auth-07), [TC-SEC-05](test-cases.md#tc-sec-05), [TC-SEC-06](test-cases.md#tc-sec-06), [TC-SEC-07](test-cases.md#tc-sec-07), [TC-SEC-08](test-cases.md#tc-sec-08) | PASS |
| FR-SEC-03 | Serve over HTTPS with security headers, private data stores and no public default credentials | P0 | [TC-SEC-01](test-cases.md#tc-sec-01), [TC-SEC-02](test-cases.md#tc-sec-02), [TC-SEC-03](test-cases.md#tc-sec-03) | FAIL |
| FR-NUR-01 | Nurse edits registration, council, experience, city, specialties, rates and availability | P0 | [TC-NUR-01](test-cases.md#tc-nur-01) | PASS |
| FR-NUR-02 | Nurse enables service categories | P0 | [TC-NUR-01](test-cases.md#tc-nur-01) | PASS |
| FR-NUR-03 | Nurse uploads credentials (PDF, JPG, PNG) to private storage; upload submits the profile for review | P0 | [TC-NUR-02](test-cases.md#tc-nur-02), [TC-NUR-03](test-cases.md#tc-nur-03), [TC-ADM-03](test-cases.md#tc-adm-03) | FAIL |
| FR-AGY-01 | Agency owner completes the agency profile; saving submits it for review | P0 | [TC-AGY-01](test-cases.md#tc-agy-01) | PASS |
| FR-AGY-02 | Agency adds roster nurses, who receive a one-time temporary password | P0 | [TC-AGY-02](test-cases.md#tc-agy-02) | PASS |
| FR-PAT-01 | Patient keeps one profile with address, emergency contact, allergies and family members (API only) | P1 | [TC-PAT-01](test-cases.md#tc-pat-01) | PASS |
| FR-MKT-01 | Anyone can browse verified providers only, and filter by city, specialty and service | P0 | [TC-MKT-01](test-cases.md#tc-mkt-01), [TC-MKT-02](test-cases.md#tc-mkt-02), [TC-ADM-08](test-cases.md#tc-adm-08) | FAIL |
| FR-MKT-02 | Provider profile shows rates, specialties and a masked licence number | P0 | [TC-MKT-03](test-cases.md#tc-mkt-03) | PASS |
| FR-SVC-01 | Admin creates, edits and deactivates service categories (API only) | P1 | [TC-SVC-01](test-cases.md#tc-svc-01) | PASS |
| FR-BOOK-01 | Patient books a verified provider with service, start time, duration (1–24 hours), address and recipient | P0 | [TC-BOOK-01](test-cases.md#tc-book-01), [TC-BOOK-02](test-cases.md#tc-book-02), [TC-BOOK-08](test-cases.md#tc-book-08) | FAIL |
| FR-BOOK-02 | Server prices the booking: hourly rate × hours plus a 10% platform fee; category base price if no rate | P0 | [TC-BOOK-01](test-cases.md#tc-book-01), [TC-BOOK-08](test-cases.md#tc-book-08) | PASS |
| FR-BOOK-03 | Provider accepts or rejects a REQUESTED booking | P0 | [TC-BOOK-04](test-cases.md#tc-book-04), [TC-BOOK-08](test-cases.md#tc-book-08) | PASS |
| FR-BOOK-04 | Agency assigns a verified, free roster nurse to an ACCEPTED booking | P0 | [TC-BOOK-08](test-cases.md#tc-book-08), [TC-BOOK-09](test-cases.md#tc-book-09) | PASS |
| FR-BOOK-05 | A visit moves to IN_PROGRESS only after payment, then to COMPLETED | P0 | [TC-BOOK-05](test-cases.md#tc-book-05), [TC-BOOK-06](test-cases.md#tc-book-06), [TC-BOOK-08](test-cases.md#tc-book-08) | PASS |
| FR-BOOK-06 | Patient or provider cancels before the visit starts; a paid booking is marked REFUNDED | P0 | [TC-BOOK-07](test-cases.md#tc-book-07) | PASS |
| FR-BOOK-07 | Block overlapping bookings for the same nurse, and past start times | P0 | [TC-BOOK-02](test-cases.md#tc-book-02), [TC-BOOK-03](test-cases.md#tc-book-03), [TC-BOOK-09](test-cases.md#tc-book-09) | FAIL |
| FR-PAY-01 | Patient pays through a simulated Razorpay step labelled test mode | P0 | [TC-PAY-01](test-cases.md#tc-pay-01) | PASS |
| FR-ADM-01 | Admin dashboard shows pending verifications, active bookings and alerts | P0 | [TC-ADM-02](test-cases.md#tc-adm-02) | PASS |
| FR-ADM-02 | Admin approves or rejects nurses and agencies | P0 | [TC-ADM-03](test-cases.md#tc-adm-03), [TC-ADM-04](test-cases.md#tc-adm-04) | PASS |
| FR-ADM-03 | Admin monitors all bookings and their timelines | P0 | [TC-ADM-05](test-cases.md#tc-adm-05) | PASS |
| FR-ADM-04 | Admin suspends and reactivates users; suspension ends sessions | P0 | [TC-ADM-07](test-cases.md#tc-adm-07), [TC-ADM-08](test-cases.md#tc-adm-08) | FAIL |
| FR-ADM-05 | Admin views hash-chained audit events, redacted logs and security events | P0 | [TC-ADM-06](test-cases.md#tc-adm-06) | PASS |
| FR-ADM-06 | Health and readiness report MongoDB, Redis and RustFS | P1 | [TC-ADM-01](test-cases.md#tc-adm-01) | PASS |

## Test execution log (in run order)

| Test case | Title | Requirements | Priority | Result | Defect / notes |
| --- | --- | --- | --- | --- | --- |
| [TC-SEC-01](test-cases.md#tc-sec-01) | Demo accounts are rejected | FR-SEC-03 | P0 | PASS | Run against the public site |
| [TC-SEC-02](test-cases.md#tc-sec-02) | HTTPS and security headers | FR-SEC-03 | P0 | FAIL | Public home page lacks nosniff and X-Frame-Options; HTTP redirect not tested |
| [TC-SEC-03](test-cases.md#tc-sec-03) | Data stores are not exposed | FR-SEC-03 | P0 | NOT RUN | Manual: needs a second machine |
| [TC-ADM-01](test-cases.md#tc-adm-01) | Health and readiness | FR-ADM-06 | P1 | PASS |  |
| [TC-AUTH-01](test-cases.md#tc-auth-01) | Register patient P1 | FR-AUTH-01 | P0 | PASS |  |
| [TC-AUTH-02](test-cases.md#tc-auth-02) | Register nurse N1 and agency A1 | FR-AUTH-01 | P0 | PASS |  |
| [TC-AUTH-03](test-cases.md#tc-auth-03) | Registration validation | FR-AUTH-01 | P0 | PASS |  |
| [TC-AUTH-04](test-cases.md#tc-auth-04) | Verify email by code | FR-AUTH-03 | P1 | PASS |  |
| [TC-AUTH-05](test-cases.md#tc-auth-05) | Verify by link and resend | FR-AUTH-03 | P1 | PASS |  |
| [TC-AUTH-06](test-cases.md#tc-auth-06) | Sign in by email and username | FR-AUTH-02 | P0 | PASS |  |
| [TC-AUTH-07](test-cases.md#tc-auth-07) | Wrong credentials | FR-AUTH-02, FR-SEC-02 | P0 | PASS |  |
| [TC-AUTH-08](test-cases.md#tc-auth-08) | Sign out | FR-AUTH-06 | P0 | PASS |  |
| [TC-AUTH-09](test-cases.md#tc-auth-09) | Session survives reload and token expiry | FR-AUTH-05 | P0 | PASS |  |
| [TC-AUTH-10](test-cases.md#tc-auth-10) | Refresh token reuse is detected | FR-AUTH-05 | P0 | PASS |  |
| [TC-AUTH-11](test-cases.md#tc-auth-11) | List and revoke sessions | FR-AUTH-06 | P0 | PASS |  |
| [TC-AUTH-12](test-cases.md#tc-auth-12) | Update own name and phone | FR-AUTH-07 | P2 | PASS |  |
| [TC-AUTH-13](test-cases.md#tc-auth-13) | Reset password by code | FR-AUTH-04, FR-AUTH-06 | P0 | PASS |  |
| [TC-AUTH-14](test-cases.md#tc-auth-14) | Reset by link; unknown email | FR-AUTH-04 | P0 | PASS |  |
| [TC-AUTH-15](test-cases.md#tc-auth-15) | Names are escaped in email | FR-AUTH-03 | P1 | PASS |  |
| [TC-SVC-01](test-cases.md#tc-svc-01) | Manage a service category | FR-SVC-01 | P1 | PASS |  |
| [TC-NUR-01](test-cases.md#tc-nur-01) | Complete nurse profile and services | FR-NUR-01, FR-NUR-02 | P0 | PASS |  |
| [TC-NUR-02](test-cases.md#tc-nur-02) | Upload credential | FR-NUR-03 | P0 | PASS |  |
| [TC-NUR-03](test-cases.md#tc-nur-03) | Upload limits and privacy | FR-NUR-03, FR-SEC-01 | P0 | FAIL | 12 MB file accepted; screen says 10 MB |
| [TC-MKT-01](test-cases.md#tc-mkt-01) | Unverified providers are hidden | FR-MKT-01 | P0 | PASS |  |
| [TC-AGY-01](test-cases.md#tc-agy-01) | Complete agency profile | FR-AGY-01 | P0 | PASS |  |
| [TC-AGY-02](test-cases.md#tc-agy-02) | Add a roster nurse | FR-AGY-02 | P0 | PASS |  |
| [TC-ADM-02](test-cases.md#tc-adm-02) | Admin dashboard counts | FR-ADM-01 | P0 | PASS |  |
| [TC-ADM-03](test-cases.md#tc-adm-03) | Reject then resubmit | FR-ADM-02, FR-NUR-03 | P0 | PASS |  |
| [TC-ADM-04](test-cases.md#tc-adm-04) | Approve providers | FR-ADM-02 | P0 | PASS |  |
| [TC-NUR-04](test-cases.md#tc-nur-04) | Provider cannot self-verify | FR-SEC-01 | P0 | PASS |  |
| [TC-PAT-01](test-cases.md#tc-pat-01) | Patient profile | FR-PAT-01 | P1 | PASS |  |
| [TC-MKT-02](test-cases.md#tc-mkt-02) | Search and filter | FR-MKT-01 | P0 | PASS |  |
| [TC-MKT-03](test-cases.md#tc-mkt-03) | Provider profile | FR-MKT-02 | P0 | PASS |  |
| [TC-BOOK-01](test-cases.md#tc-book-01) | Book an independent nurse | FR-BOOK-01, FR-BOOK-02 | P0 | PASS |  |
| [TC-BOOK-02](test-cases.md#tc-book-02) | Booking validation | FR-BOOK-01, FR-BOOK-07 | P0 | FAIL | API accepts a 25-hour booking; only the screen limits it to 24 |
| [TC-BOOK-03](test-cases.md#tc-book-03) | Double booking is blocked | FR-BOOK-07 | P0 | PASS |  |
| [TC-BOOK-04](test-cases.md#tc-book-04) | Accept and reject | FR-BOOK-03 | P0 | PASS |  |
| [TC-BOOK-05](test-cases.md#tc-book-05) | No start before payment | FR-BOOK-05 | P0 | PASS |  |
| [TC-PAY-01](test-cases.md#tc-pay-01) | Pay in test mode | FR-PAY-01 | P0 | PASS |  |
| [TC-BOOK-06](test-cases.md#tc-book-06) | Start and complete | FR-BOOK-05 | P0 | PASS |  |
| [TC-BOOK-07](test-cases.md#tc-book-07) | Cancel a paid booking | FR-BOOK-06 | P0 | PASS |  |
| [TC-BOOK-08](test-cases.md#tc-book-08) | Agency flow | FR-BOOK-01, FR-BOOK-02, FR-BOOK-03, FR-BOOK-04, FR-BOOK-05 | P0 | PASS |  |
| [TC-BOOK-09](test-cases.md#tc-book-09) | Assignment rules | FR-BOOK-04, FR-BOOK-07 | P0 | PASS |  |
| [TC-SEC-04](test-cases.md#tc-sec-04) | Cross-user access is blocked | FR-SEC-01 | P0 | PASS |  |
| [TC-ADM-05](test-cases.md#tc-adm-05) | Booking monitor | FR-ADM-03 | P0 | PASS |  |
| [TC-ADM-06](test-cases.md#tc-adm-06) | Audit, logs and security feed | FR-ADM-05 | P0 | PASS | API: hash chain checked on latest 100 events, sequential writes only |
| [TC-ADM-07](test-cases.md#tc-adm-07) | Suspend and reactivate | FR-ADM-04 | P0 | PASS |  |
| [TC-ADM-08](test-cases.md#tc-adm-08) | Suspended provider is hidden | FR-ADM-04, FR-MKT-01 | P0 | FAIL | Suspended nurse still listed in search |
| [TC-SEC-05](test-cases.md#tc-sec-05) | Failed sign-in lockout | FR-SEC-02 | P0 | PASS |  |
| [TC-SEC-06](test-cases.md#tc-sec-06) | Code guessing limit | FR-SEC-02 | P0 | PASS |  |
| [TC-SEC-07](test-cases.md#tc-sec-07) | Code request limit | FR-SEC-02 | P1 | PASS |  |
| [TC-SEC-08](test-cases.md#tc-sec-08) | Request rate limit and spoofing | FR-SEC-02 | P1 | PASS | API: rate limit only; header spoofing not tested |
