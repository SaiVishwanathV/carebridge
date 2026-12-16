# Assumptions, Environment Constraints & Open Questions

---

## 1. Environment & Tooling Constraints

1. **Google Stitch Unavailable:**
   - Google Stitch (MCP/tool) is **not available** in this execution environment.
   - Per project rules ("Do not invent completed Google Stitch screens"), no Stitch-generated UI screens are claimed.
   - Instead, the complete Design System (`design-system.md`), theme tokens (`design-tokens.json`), reusable component inventory (`component-inventory.md`), 76-screen inventory (`screen-inventory.md`), and API-to-screen schema (`design-schema.md`) have been formally documented in Markdown/JSON so React + Tailwind implementation can proceed without ambiguity.
2. **Docker Desktop Currently Stopped Locally:**
   - The local Docker Desktop daemon is currently stopped in this environment.
   - Container builds, `docker compose up`, health-check verification, and persistence tests (Phase 7) cannot execute until Docker Desktop is started locally or run in a CI runner with Docker enabled.

---

## 2. External Integration & Sandbox Requirements

| Integration | Required Env / Sandbox Credentials | Fallback / Demo Behavior |
| :--- | :--- | :--- |
| **Google OIDC** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | If unconfigured, `/api/v1/auth/providers` reports Google OIDC as `integration_ready` (disabled) rather than faking a live OAuth login; username/password remains fully functional. |
| **Apple Sign In (OIDC)** | `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | Same provider abstraction: clearly labeled integration-ready if Apple Developer credentials are absent. |
| **Razorpay (Test Mode)** | `RAZORPAY_KEY_ID` (`rzp_test_...`), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | All payment UIs display a `TEST MODE` badge. If keys are absent in local dev, P1 payment checkout is disabled or labeled as simulated test-mode without claiming real settlement. |
| **Google Maps** | `GOOGLE_MAPS_API_KEY` (Places/Geocoding) | City/pincode + structured address fields work without Maps API; map pin/autocomplete activates when key is provided. |
| **Email / SMS** | `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` / SMS gateway key | In-app notifications (`GET /api/v1/notifications`) and structured operational logs record notification dispatches when external SMTP/SMS keys are not configured. |
| **RustFS (S3-Compatible)** | `RUSTFS_ENDPOINT`, `RUSTFS_ACCESS_KEY`, `RUSTFS_SECRET_KEY`, `RUSTFS_BUCKET` | Provisioned via Docker Compose; all buckets private; access strictly via short-lived signed URLs. |

---

## 3. Indian Healthcare & Regulatory Verification Items (Open Questions)

1. **INC / State Nursing Council (SNC) Verification:**
   - *Assumption:* There is no single universal, real-time public REST API covering the Indian Nursing Council (INC) and all State Nursing Councils (e.g., KNC, MNC, TNC) for automated license verification.
   - *Decision for MVP (P0):* Nurses upload their INC/SNC registration certificate and government ID to private RustFS storage, and Platform/Ops Admins manually verify and approve/reject via `ADM-04` / `ADM-06`.
   - *Open Question:* Which states will be targeted at launch so admin verification SOPs can include state-specific council portal lookup links?
2. **DPDP Act 2023 (Digital Personal Data Protection Act, India):**
   - *Assumption:* Patient clinical notes, family member details, and nurse identity documents constitute sensitive personal data requiring explicit consent at registration (`PAT-02`), data minimization in logs (no PII/health notes in operational logs), and data residency in India-region infrastructure for production.
   - *Open Question:* Confirm exact retention period for audit logs, medical/booking notes, and uploaded KYC documents after account deletion requests.
3. **Clinical Establishments Act & Agency Licensing:**
   - *Assumption:* Nursing agencies must upload state/municipal business registration and applicable clinical establishment/manpower licenses during `AGN-03` before appearing in the marketplace.
   - *Open Question:* Confirm mandatory document checklist per Indian state for agency onboarding.
4. **GST, TDS & Marketplace Payouts:**
   - *Assumption:* Healthcare services by qualified nurses may have specific GST exemptions, whereas platform convenience/commission fees attract GST. Payouts and Razorpay Route/settlements are deferred to P1/P2.
   - *Open Question:* Confirm exact commission model (percentage vs. flat fee) and TDS withholding rules with finance/legal counsel prior to live production payments.
5. **Emergency Disclaimer:**
   - *Assumption:* The platform is strictly for **scheduled home nursing care**, not emergency/ambulance dispatch. All booking & landing screens should display a clear non-emergency disclaimer ("For medical emergencies, call 112 / 108 or visit the nearest hospital").
