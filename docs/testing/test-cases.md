# CareBridge manual test cases (live production)

Replace `YOUR-DOMAIN` with the production host. Run the groups in order. Record results in [traceability-matrix.md](traceability-matrix.md).

## Before you start

1. **Demo passwords are public.** The login page's "Investor Demo Quick-Fill" contains four passwords, including the platform admin's. If production was seeded, anyone can sign in as admin. Fix this first (TC-SEC-01).
2. **Email may not leave the server.** `compose.yaml` defaults to Rigel's development inbox (`cd rigel && rigel services up --only mail`). Configure `SMTP_*` for real delivery to users.
3. **HTTPS is required.** In production mode the session cookie is Secure, and the bundled nginx only listens on port 80.
4. **Check which build is live.** Branch `fix/e2e-test-findings` had uncommitted changes on 2026-12-17. Results marked **[new build]** fail until those are deployed.
5. **Keep it safe.** Use only test accounts named `QA` and no real patient data. Keep Razorpay keys as placeholders: the UI sends a mock signature, so real keys break payment. Test in a quiet window, because test providers and bookings are visible to real users.

## Test accounts

Use one inbox you own with plus-addressing, and a private window per role. Choose a new password (8+ characters, one uppercase, one number).

| Alias | Role | Email | Created by |
| --- | --- | --- | --- |
| P1, P2 | Patient | you+p1@…, you+p2@… | Register page |
| N1 | Independent nurse | you+n1@… | Register page |
| A1 | Agency owner | you+a1@… | Register page |
| R1 | Agency roster nurse | you+r1@… | A1 (TC-AGY-02) |
| ADM | Platform admin | you+admin@… | Existing admin |

Registration cannot create an admin. If the seeded admin exists, move it to your inbox on the server, then use Forgot password:

```bash
docker compose exec mongodb mongosh carebridge --eval 'db.users.updateOne({email:"admin@carebridge.in"},{$set:{email:"you+admin@example.com"}})'
```

Booking needs an active service category. If `/api/v1/services/categories` is empty, create one as ADM (TC-SVC-01).

## Console helper

For API steps, open a private window on your site, press F12 and paste:

```javascript
const api = async (path, {method='GET', body, token}={}) => {
  const r = await fetch('/api/v1' + path, {method,
    headers: {'Content-Type':'application/json', ...(token && {Authorization:'Bearer ' + token})},
    body: body && JSON.stringify(body)});
  const d = await r.json().catch(() => ({}));
  console.log(r.status, d);
  return d;
};
const login = async (identifier, password) =>
  (await api('/auth/login', {method:'POST', body:{identifier, password}})).accessToken;
```

## 1. Pre-flight (run first)

### TC-SEC-01

**Demo accounts are rejected** · P0 · FR-SEC-03

1. Open `/login`.
2. Click each of the four "Investor Demo Quick-Fill" accounts and press Sign In.

**Expected:** All four fail with "Invalid email/username or password." Any success is a release blocker: change that password now.

### TC-SEC-02

**HTTPS and security headers** · P0 · FR-SEC-03

1. Run `curl -sI http://YOUR-DOMAIN`.
2. Run `curl -sI https://YOUR-DOMAIN`.
3. Run `curl -sI https://YOUR-DOMAIN/api/v1/health`.

**Expected:** HTTP redirects to HTTPS with a valid certificate. Responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options` and `Referrer-Policy`.

### TC-SEC-03

**Data stores are not exposed** · P0 · FR-SEC-03

1. From a machine outside the server, run `nc -zv YOUR-DOMAIN PORT` for 27017, 6379, 1025, 8025, 9000 and 9001.
2. If 9001 is open, try the default RustFS keys from `compose.yaml`.

**Expected:** 27017, 6379, 1025 and 8025 are closed. 9001 is closed. 9000 is open only if browser uploads need it, over TLS. Default keys do not work.

### TC-ADM-01

**Health and readiness** · P1 · FR-ADM-06

1. Open `/api/v1/health` and `/api/v1/ready`.
2. Sign in as ADM and open `/admin/health`.

**Expected:** `status` is `ok` and `ready`; `mongodb`, `redis` and `rustfs` are all true, and the page agrees.

## 2. Registration and sign-in

### TC-AUTH-01

**Register patient P1** · P0 · FR-AUTH-01

1. Open `/register`, choose Patient.
2. Enter a name, username `qa.p1`, your +p1 email, phone and password.
3. Submit. Repeat for P2.

**Expected:** Account is created and you are signed in. **[new build]** the Verify email screen appears first.

### TC-AUTH-02

**Register nurse N1 and agency A1** · P0 · FR-AUTH-01

1. Register `qa.n1` as Nurse.
2. In another private window, register `qa.a1` as Agency.

**Expected:** Both are created. Each dashboard shows "Verification Not Submitted".

### TC-AUTH-03

**Registration validation** · P0 · FR-AUTH-01

1. Submit an empty form.
2. Try password `password` (no uppercase or number), a 9-digit phone and the username `a b`.
3. Try P1's email again, then P1's username with a new email.

**Expected:** Field errors appear for each invalid value. Duplicates give "An account with this email or username already exists."

### TC-AUTH-04

**Verify email by code** · P1 · FR-AUTH-03

1. Open the verification email for P1.
2. Enter the 6-digit code on `/verify-email`.

**Expected:** Email arrives within 2 minutes. Screen confirms verification. **[new build]** Continue goes to the role's start page.

### TC-AUTH-05

**Verify by link and resend** · P1 · FR-AUTH-03

1. For N1, press Resend Verification Code.
2. Try the old code, then click the link in the new email.
3. Click the link a second time.

**Expected:** Old code fails. Link verifies once and points to `https://YOUR-DOMAIN`. Second use shows invalid or expired.

### TC-AUTH-06

**Sign in by email and username** · P0 · FR-AUTH-02

1. Sign in as P1 with the email, sign out, then with `qa.p1`.
2. Sign in as N1, A1 and ADM.

**Expected:** Each role lands on its own dashboard: patient, nurse, agency, admin.

### TC-AUTH-07

**Wrong credentials** · P0 · FR-AUTH-02, FR-SEC-02

1. Enter P1's email with a wrong password (once).
2. Enter an unknown email.

**Expected:** Both show the same "Invalid email/username or password." message.

### TC-AUTH-08

**Sign out** · P0 · FR-AUTH-06

1. Sign in as P1 and choose Sign Out.
2. Press the browser Back button, then open `/patient/dashboard`.

**Expected:** You are sent to `/login` and no data is shown.

### TC-AUTH-09

**Session survives reload and token expiry** · P0 · FR-AUTH-05

1. Sign in as P1.
2. Reload. Wait 16 minutes, then open another page.
3. In DevTools > Application > Cookies check `cb_refresh_token`.

**Expected:** You stay signed in. Cookie is HttpOnly, Secure, SameSite=Lax.

### TC-AUTH-10

**Refresh token reuse is detected** · P0 · FR-AUTH-05

1. `curl -c a.txt -H "Content-Type: application/json" -d '{"identifier":"qa.p1","password":"PASSWORD"}' https://YOUR-DOMAIN/api/v1/auth/login`
2. `curl -b a.txt -c b.txt -X POST https://YOUR-DOMAIN/api/v1/auth/refresh`
3. Repeat the previous command with `-b a.txt`, then once with `-b b.txt`.
4. Delete `a.txt` and `b.txt`.

**Expected:** First refresh succeeds. Reusing the old cookie returns `AUTH_REFRESH_REUSE_DETECTED`, and the newer cookie is rejected too.

### TC-AUTH-11

**List and revoke sessions** · P0 · FR-AUTH-06

1. Sign in as P1 in two browsers.
2. In a third window run `t = await login('qa.p1','PASSWORD')`, then `await api('/auth/sessions',{token:t})`.
3. Run `await api('/auth/logout-all',{method:'POST',token:t})`.
4. Click something in the first two browsers.

**Expected:** All sessions are listed. After logout-all, both browsers are signed out.

### TC-AUTH-12

**Update own name and phone** · P2 · FR-AUTH-07

1. `t = await login('qa.p1','PASSWORD')`
2. `await api('/users/me',{method:'PATCH',token:t,body:{fullName:'QA Patient One'}})`
3. Send an empty body `{}`.

**Expected:** First call returns 200 with the new name. Empty body returns a validation error.

### TC-AUTH-13

**Reset password by code** · P0 · FR-AUTH-04, FR-AUTH-06

1. Stay signed in as P2 in browser A.
2. In browser B open `/forgot-password`, request a code for P2 and set a new password.
3. Try the old password, then the new one. Return to browser A.

**Expected:** Old password fails, new one works, and browser A is signed out. **[new build]** text says "Check your email".

### TC-AUTH-14

**Reset by link; unknown email** · P0 · FR-AUTH-04

1. Request a reset for P2 and use the link in the email.
2. Use the same link again.
3. Request a reset for `nobody@example.com`.

**Expected:** Link works once. The unknown email shows the same "If an account exists…" message and sends nothing.

### TC-AUTH-15

**Names are escaped in email** · P1 · FR-AUTH-03

1. Register a test patient with full name `QA <b>bold</b>`.
2. Open the verification email.

**Expected:** **[new build]** The tags appear as plain text, not formatting.

## 3. Catalog, profiles and verification

### TC-SVC-01

**Manage a service category** · P1 · FR-SVC-01

1. Sign in: `t = await login('you+admin@example.com','PASSWORD')`.
2. `c = await api('/services/categories',{method:'POST',token:t,body:{slug:'qa-test',name:'QA Test',description:'QA only',basePriceInr:500,minPriceInr:400,maxPriceInr:600}})`
3. Repeat the call, then PATCH `/services/categories/'+c.data.id` with `{isActive:false}`.

**Expected:** Created (201); duplicate gives conflict; after deactivation it disappears from the home page.

### TC-NUR-01

**Complete nurse profile and services** · P0 · FR-NUR-01, FR-NUR-02

1. As N1 open `/nurse/profile`.
2. Enter registration number, council, experience, city `Bengaluru`, specialty `QA Care`, hourly rate 800, visit rate 1400. Save.
3. Enable one service category, save, reload.

**Expected:** Values persist. Status is still not submitted until a document is uploaded.

### TC-NUR-02

**Upload credential** · P0 · FR-NUR-03

1. As N1 on `/nurse`, choose a small PDF (dummy content) and Upload to Vault.

**Expected:** Document is listed, status becomes "Verification Under Review". An upload error points to the storage public URL or CORS setting.

### TC-NUR-03

**Upload limits and privacy** · P0 · FR-NUR-03, FR-SEC-01

1. Try a `.docx`, then a 12 MB PDF.
2. As N1 get the document id from `GET /documents`; as P1 call `GET /documents/ID/download-url`.

**Expected:** `.docx` is rejected. The 12 MB file should be rejected (screen says 10 MB; the server allows 20 MB, so expect a FAIL). P1 gets 403.

### TC-MKT-01

**Unverified providers are hidden** · P0 · FR-MKT-01

1. Signed out, search the home page for `QA`.

**Expected:** N1 and A1 do not appear.

### TC-AGY-01

**Complete agency profile** · P0 · FR-AGY-01

1. As A1 open `/agency/nurses`.
2. Enter agency name `QA Agency`, licence number, city `Bengaluru`. Save.

**Expected:** Status becomes pending review.

### TC-AGY-02

**Add a roster nurse** · P0 · FR-AGY-02

1. As A1 onboard R1 with your +r1 email.
2. Copy the temporary password. Reload the page.
3. Sign in as R1 with it.
4. Onboard the same email again.

**Expected:** Password is shown once only. R1 can sign in. The repeat is refused.

### TC-ADM-02

**Admin dashboard counts** · P0 · FR-ADM-01

1. As ADM open `/admin/dashboard`.

**Expected:** Pending queue lists N1, R1 and QA Agency, and counts match.

### TC-ADM-03

**Reject then resubmit** · P0 · FR-ADM-02, FR-NUR-03

1. Reject N1 with reason `QA blurry scan`.
2. As N1 open `/nurse`, then upload the document again.

**Expected:** N1 sees Rejected. After upload the status returns to Under Review and N1 is back in the queue.

### TC-ADM-04

**Approve providers** · P0 · FR-ADM-02

1. Approve N1, R1 and QA Agency.
2. Reload each provider's dashboard.

**Expected:** All show Verified.

### TC-NUR-04

**Provider cannot self-verify** · P0 · FR-SEC-01

1. `t = await login('qa.n1','PASSWORD')`
2. `await api('/nurses/me',{method:'PATCH',token:t,body:{verificationStatus:'VERIFIED'}})`

**Expected:** 403, "cannot modify or self-approve".

### TC-PAT-01

**Patient profile** · P1 · FR-PAT-01

1. `t = await login('qa.p1','PASSWORD')`
2. `p = await api('/patients/profiles',{token:t})`
3. PATCH `/patients/profiles/'+p.data[0].id` with city, address and `allergies:['QA']`.
4. As P2, PATCH the same id.

**Expected:** P1's changes persist. P2 gets 403.

## 4. Marketplace

### TC-MKT-02

**Search and filter** · P0 · FR-MKT-01

1. Signed out, filter city `Bengaluru`, specialty `QA Care`, then a service category.
2. Search a nonsense city, then Reset all filters.

**Expected:** N1 appears for matching filters. "No matching providers found" for nonsense. Reset restores the list.

### TC-MKT-03

**Provider profile** · P0 · FR-MKT-02

1. Open N1 and QA Agency profiles.
2. Open `/nurses/000000000000000000000000`.

**Expected:** Rates and specialties are right; licence number shows only the last 4 characters. Unknown id shows "Provider not found".

## 5. Booking and payment

### TC-BOOK-01

**Book an independent nurse** · P0 · FR-BOOK-01, FR-BOOK-02

1. As P1 open N1, choose Book Shift.
2. Pick the service, tomorrow 10:00, 4 hours, city, address, recipient `QA Recipient`.
3. Submit.

**Expected:** Booking page shows status REQUESTED, payment PENDING, service ₹3,200, fee ₹320, total ₹3,520, matching the estimate.

### TC-BOOK-02

**Booking validation** · P0 · FR-BOOK-01, FR-BOOK-07

1. Try an empty form, duration 0 and 25, a 2-character address.
2. Choose a start time yesterday.

**Expected:** Each is refused with a clear message; nothing is created.

### TC-BOOK-03

**Double booking is blocked** · P0 · FR-BOOK-07

1. As P2 book N1 for tomorrow 12:00, 2 hours.
2. Then book 14:00, 2 hours.

**Expected:** 12:00 fails: "This nurse already has a booking during that time." 14:00 succeeds.

### TC-BOOK-04

**Accept and reject** · P0 · FR-BOOK-03

1. As N1 accept P1's booking and reject P2's.
2. Check both as patients.

**Expected:** P1 sees ACCEPTED, P2 sees REJECTED, both in the timeline.

### TC-BOOK-05

**No start before payment** · P0 · FR-BOOK-05

1. As N1 press Start Visit on P1's unpaid booking.

**Expected:** Refused: the patient has not paid.

### TC-PAY-01

**Pay in test mode** · P0 · FR-PAY-01

1. As P1 open the booking and press the pay button.
2. Reload.

**Expected:** Screen is labelled TEST MODE, payment becomes CAPTURED, no money moves, and no second pay button appears.

### TC-BOOK-06

**Start and complete** · P0 · FR-BOOK-05

1. As N1 press Start Visit, then Complete Visit.
2. As P1 try to cancel.

**Expected:** IN_PROGRESS then COMPLETED with timeline entries. No cancel option.

### TC-BOOK-07

**Cancel a paid booking** · P0 · FR-BOOK-06

1. P1 books N1 for a new day, N1 accepts, P1 pays.
2. P1 cancels with reason `QA cancel`.

**Expected:** CANCELLED, payment REFUNDED, reason in the timeline.

### TC-BOOK-08

**Agency flow** · P0 · FR-BOOK-01, FR-BOOK-02, FR-BOOK-03, FR-BOOK-04, FR-BOOK-05

1. P1 books QA Agency and pays.
2. A1 accepts, then assigns R1.
3. R1 signs in, starts and completes the visit.

**Expected:** ACCEPTED, ASSIGNED, IN_PROGRESS, COMPLETED. Price uses the category base rate (the agency form sets no rate).

### TC-BOOK-09

**Assignment rules** · P0 · FR-BOOK-04, FR-BOOK-07

1. Onboard roster nurse R2 and leave unverified. Try assigning R2.
2. Make two agency bookings at the same time; assign R1 to both.

**Expected:** R2 is refused (verification required). The second R1 assignment is refused as a conflict.

### TC-SEC-04

**Cross-user access is blocked** · P0 · FR-SEC-01

1. Copy the URL of a P1 booking. Open it as P2.
2. As P1 open `/admin/dashboard` and `/agency`.
3. `t = await login('qa.p1','PASSWORD'); await api('/admin/dashboard',{token:t})`
4. `await api('/bookings')` without a token.

**Expected:** P2 sees no booking data. P1 is redirected. API returns 403, then 401.

## 6. Administration and audit

### TC-ADM-05

**Booking monitor** · P0 · FR-ADM-03

1. As ADM open `/admin/bookings`.
2. Filter by status, search a booking code, open its timeline.

**Expected:** All test bookings appear with correct status, amounts and history.

### TC-ADM-06

**Audit, logs and security feed** · P0 · FR-ADM-05

1. Open `/admin/audit`; find your register, verify, booking and payment events. Inspect one.
2. Open the Operational Logs tab and `/admin/health`.

**Expected:** Each action has actor, time, correlation id and hash, and each Previous Hash equals the older event's hash. Emails and IPs in logs are masked. Events created at the same moment may share a previous hash: record that as a defect.

### TC-ADM-07

**Suspend and reactivate** · P0 · FR-ADM-04

1. Keep P2 signed in. As ADM suspend P2 in `/admin/health` > User Management.
2. Click in P2's browser, then try to sign in.
3. Reactivate P2 and sign in.
4. Try suspending your own admin account.

**Expected:** P2 is signed out and sees "Your account is suspended". Works again after reactivation. Self-suspension is not possible.

### TC-ADM-08

**Suspended provider is hidden** · P0 · FR-ADM-04, FR-MKT-01

1. Suspend N1. Signed out, search for N1 and try to book as P1.
2. Reactivate N1.

**Expected:** N1 should be hidden and unbookable. The code filters on verification status only, so expect a FAIL.

## 7. Throttling (run last; can block your IP for 15 minutes)

### TC-SEC-05

**Failed sign-in lockout** · P0 · FR-SEC-02

1. Enter a wrong password for P2 six times.
2. Within 15 minutes try the correct one.
3. Sign in as P1.

**Expected:** **[new build]** After 5 failures: "Too many failed sign-in attempts." P1 can still sign in.

### TC-SEC-06

**Code guessing limit** · P0 · FR-SEC-02

1. Request a reset code for P1.
2. Enter 6 wrong codes, one every 15 seconds.
3. Try the right code.

**Expected:** **[new build]** After 5 wrong codes: "Too many wrong codes"; the right code no longer works.

### TC-SEC-07

**Code request limit** · P1 · FR-SEC-02

1. Request a reset code for one test account 6 times, 15 seconds apart.

**Expected:** **[new build]** The same message every time, but only 5 emails arrive in an hour.

### TC-SEC-08

**Request rate limit and spoofing** · P1 · FR-SEC-02

1. Run `for i in $(seq 1 12); do curl -s -o /dev/null -w "%{http_code}\n" -H "X-Forwarded-For: 10.0.0.$i" -H "Content-Type: application/json" -d '{}' https://YOUR-DOMAIN/api/v1/auth/login; done`

**Expected:** 429 appears after 10 requests. **[new build]** a fake `X-Forwarded-For` does not reset the count.

## Cleanup

1. Cancel any open test bookings.
2. Remove test providers from the marketplace. Suspending is not enough; as ADM reject each one:
   `await api('/admin/verifications/nurses/NURSE_ID/decision',{method:'POST',token:t,body:{decision:'REJECTED',remarks:'QA cleanup'}})` (use `agencies/AGENCY_ID` for the agency).
3. Deactivate the QA service category.
4. Suspend the test accounts, and delete local cookie files.

Audit records stay by design.
