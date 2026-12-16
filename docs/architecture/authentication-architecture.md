# Authentication Architecture — Home Healthcare Nurse Marketplace

## 1. Authentication Methods

The platform supports three primary authentication capabilities unified behind a provider-agnostic identity architecture:

1. **Username / Email & Password**
2. **Google Sign-In (OpenID Connect)**
3. **Apple Sign In (OpenID Connect)**
4. **Extensible OIDC Providers** (via generic `OIDCProvider` adapter)

---

## 2. Username & Password Authentication

### 2.1 Password Hashing (Argon2id)
Passwords are never stored in plaintext or encrypted reversible form. All password hashing uses **Argon2id** (`argon2` npm package) with the following baseline parameters:

| Parameter | Value | Rationale |
| :--- | :--- | :--- |
| Variant | `Argon2id` | Hybrid resistance against GPU cracking and side-channel attacks |
| Memory Cost (`m`) | `65536` KiB (64 MiB) | OWASP-recommended minimum memory hardness |
| Time Cost (`t`) | `3` iterations | Balances latency (~150–250 ms) with brute-force resistance |
| Parallelism (`p`) | `1` thread | Predictable CPU/memory usage under concurrent Node.js logins |
| Salt Length | `16` bytes (CSPRNG) | Unique per-password cryptographic salt |
| Hash Length | `32` bytes | 256-bit derived key output |

### 2.2 Parameter Migration Strategy
- The PHC-formatted Argon2id string embeds `$argon2id$v=19$m=...,t=...,p=...$`.
- During successful login, `PasswordService.needsRehash(storedHash)` checks whether the stored parameters are weaker than the current configured policy.
- If weaker (or if migrating from a legacy hash), the service transparently re-hashes the verified plaintext password with the current Argon2id parameters and updates `User.passwordHash` in MongoDB.

### 2.3 Account Lifecycle & Protections
- **Unique Identity**: Unique `username` (case-insensitive normalized) and unique `email` (lowercased/trimmed).
- **Password Policy**: Minimum 12 characters, maximum 128 characters, checked against common/breached password lists; no arbitrary composition rules that weaken entropy.
- **Email Verification**: Cryptographically random 256-bit token, stored as a SHA-256 hash in Redis/MongoDB with 24-hour TTL.
- **Password Reset & Recovery**: Single-use, short-lived (15 min) hashed token; resets revoke all active refresh-token families and emit a security audit event.
- **Account Enumeration Prevention**: Login, registration, and password-reset endpoints return uniform generic messages and consistent response timing.

---

## 3. Provider-Agnostic OIDC Architecture

External identities are decoupled from `User` records via a dedicated `ExternalIdentity` collection (`provider`, `providerSubjectId`, `userId`, `emailAtProvider`, `linkedAt`).

```mermaid
classDiagram
    class IdentityProvider {
        <<interface>>
        +getProviderId() string
        +buildAuthorizationUrl(params) Promise~AuthUrlResult~
        +exchangeAndVerifyCallback(input) Promise~VerifiedExternalIdentity~
    }
    class GoogleProvider {
        +getProviderId() "google"
        +buildAuthorizationUrl(params)
        +exchangeAndVerifyCallback(input)
    }
    class AppleProvider {
        +getProviderId() "apple"
        +buildAuthorizationUrl(params)
        +exchangeAndVerifyCallback(input)
    }
    class OIDCProvider {
        -issuerConfig
        +getProviderId() string
        +buildAuthorizationUrl(params)
        +exchangeAndVerifyCallback(input)
    }
    class AuthenticationService
    class AccountLinkingService
    class SessionService
    class TokenService

    IdentityProvider <|.. GoogleProvider
    IdentityProvider <|.. AppleProvider
    IdentityProvider <|.. OIDCProvider
    AuthenticationService --> IdentityProvider
    AuthenticationService --> SessionService
    AuthenticationService --> TokenService
    AccountLinkingService --> IdentityProvider
```

### 3.1 OAuth 2.0 / OIDC Security Flow
All OIDC logins use **Authorization Code Flow + PKCE (`S256`)**:
1. Backend generates `state` (256-bit random), `nonce` (256-bit random), and `code_verifier` / `code_challenge`.
2. Backend stores `{ state, codeVerifierHash, nonce, redirectUri, initiatedAction, userId? }` in Redis with a **10-minute TTL**.
3. User authenticates at the IdP and is redirected to an **explicitly allowlisted `redirect_uri`**.
4. Backend validates `state` (single-use atomic `GETDEL` in Redis), exchanges the authorization code with `code_verifier`, and verifies the ID token:
   - **Issuer (`iss`)**: Matches expected provider issuer.
   - **Audience (`aud`)**: Matches configured client ID.
   - **Signature**: Verified against provider's cached JWKS.
   - **Expiration (`exp`) & Issued-At (`iat`)**: Within clock-skew tolerance (60s).
   - **Nonce (`nonce`)**: Matches stored session nonce.
   - **Subject (`sub`)**: Stable, immutable provider subject identifier used as the primary lookup key.

### 3.2 GoogleProvider Specifics
- Uses Google's OIDC discovery (`https://accounts.google.com/.well-known/openid-configuration`).
- Checks `email_verified === true` before trusting email claims.

### 3.3 AppleProvider Specifics
- Supports Apple's `response_mode=form_post` callback.
- Generates short-lived `client_secret` JWT signed with Apple ES256 private key.
- Handles **Private Relay emails** (`@privaterelay.appleid.com`) without assuming they match a user's primary email.
- Captures user's `name` on **first consent only** (Apple only sends name/email in the initial `form_post` payload).

---

## 4. Account Linking Rules

> **Critical Rule**: Accounts are **NEVER** automatically linked solely because an external provider returns the same email address as an existing local account.

1. **Authenticated Linking**: A logged-in user initiates `/auth/providers/:provider/link` from account settings, completes OIDC verification, and links `(provider, sub)` to their `userId`.
2. **Conflict Handling**: If `(provider, sub)` is already linked to another `userId`, linking is rejected with `409 Conflict` and logged as a security event.
3. **Unauthenticated Sign-In with Matching Email**: If a new OIDC `sub` arrives with an email matching an existing unlinked account, the backend prompts for explicit authentication (e.g., password login + linking confirmation) rather than silently merging accounts.

---

## 5. Token & Session Architecture

```mermaid
sequenceDiagram
    participant C as Browser SPA
    participant B as Backend API
    participant R as Redis
    participant M as MongoDB

    C->>B: POST /api/v1/auth/login (credentials)
    B->>M: Verify User & Argon2id hash
    B->>M: Create Session (familyId, tokenHash, expiresAt)
    B-->>C: 200 OK { accessToken (15m JWT in memory) } + Set-Cookie: refresh_token (HttpOnly, Secure, SameSite=Lax)

    C->>B: POST /api/v1/auth/refresh (Cookie: refresh_token)
    B->>M: Lookup & rotate refresh token atomically
    alt Token Valid & Unused
        B->>M: Mark old token used, issue new refresh token in same family
        B-->>C: 200 OK { new accessToken } + Set-Cookie: new refresh_token
    else Token Reuse Detected!
        B->>M: Revoke ENTIRE token family (all sessions in family)
        B->>M: Record AuditEvent (REFRESH_TOKEN_REUSE_DETECTED)
        B-->>C: 401 Unauthorized (clear cookie)
    end
```

### 5.1 Access Tokens (JWT)
- **Lifetime**: Short-lived (**15 minutes**).
- **Storage**: Held **in memory only** on the frontend (never in `localStorage` or `sessionStorage`).
- **Claims**: `sub` (userId), `sid` (sessionId), `role`, `orgId` (if agency-affiliated), `iat`, `exp`, `jti`.
- **Signing**: Asymmetric `EdDSA`/`RS256` or rotated `HS256` secret via environment configuration.

### 5.2 Refresh Tokens (HTTP-Only Cookies)
- **Format**: Opaque 256-bit cryptographically random token; stored as a **SHA-256 hash** in MongoDB `Session` collection.
- **Cookie Attributes**: `HttpOnly`, `Secure` (true in prod-like HTTPS), `SameSite=Lax` (or `Strict` where OIDC redirect flow permits; `Lax` supports top-level OIDC redirects cleanly), `Path=/api/v1/auth`.
- **Rotation & Reuse Detection**: Every refresh consumes the current token and issues a successor within the same `familyId`. Presenting an already-rotated token triggers immediate revocation of the entire `familyId` and alerts security monitoring.
- **Session Revocation**: Supports single-session logout (`POST /auth/logout`), logout-all-sessions (`POST /auth/logout-all`), and admin-triggered suspension revocation (via Redis `revoked_sessions` / `user_min_iat` check).

---

## 6. Login Throttling & Security Events

- **Multi-Dimension Rate Limiting (Redis)**:
  - IP-based sliding window (e.g., 20 attempts / 15 min).
  - Account/Identifier-based exponential backoff / temporary lock (e.g., 5 consecutive failures -> progressive delay / 15-min challenge).
- **Credential Stuffing Protection**: Global/IP anomaly thresholds and uniform error responses.
- **Security Event Logging**: All login successes, failures, lockouts, password resets, OIDC link/unlink actions, and refresh-token reuse detections emit both structured Pino operational logs (redacted) and immutable-intent `AuditEvent` records.
