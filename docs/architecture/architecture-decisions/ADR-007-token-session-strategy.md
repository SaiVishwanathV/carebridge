# ADR-007: Token and Session Strategy

- **ADR Identifier**: ADR-007
- **Title**: Short-Lived In-Memory JWT Access Tokens + Rotating HttpOnly Refresh Cookies
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
The SPA requires stateless-friendly API authentication while supporting immediate session revocation, logout-all-sessions, and protection against XSS token exfiltration and CSRF.

## Decision
Issue **short-lived JWT access tokens (15 min)** stored **in memory only** on the frontend, paired with **opaque, rotating refresh tokens** stored in `HttpOnly`, `Secure`, `SameSite=Lax` cookies (`Path=/api/v1/auth`). Refresh token hashes and `familyId` are persisted in MongoDB `Session` records with **reuse detection** (reusing an already-rotated token revokes the entire token family). Active revocations are propagated to Redis (`hc:auth:revoked:{sid}`) for immediate enforcement.

## Alternatives Considered
1. **Long-Lived JWTs in `localStorage`**: Vulnerable to XSS exfiltration and cannot be revoked without maintaining full state anyway.
2. **Server-Side Express Sessions Only**: Works well, but complicates Socket.IO/stateless verification and requires Redis/DB lookup on every single API read.

## Advantages
- XSS cannot read `HttpOnly` refresh cookies; CSRF cannot forge `Authorization: Bearer` headers.
- Refresh-token reuse detection catches stolen refresh tokens and revokes compromised sessions automatically.

## Disadvantages
- Page reloads require a silent `/auth/refresh` call to obtain a fresh in-memory access token.
- Adds rotation and family-revocation state management in `SessionService`.

## Security Implications
- Eliminates persistent sensitive tokens in browser storage (`localStorage`).
- Cookie-backed `/auth/refresh` and `/auth/logout` endpoints must enforce `Origin` validation and CSRF header checks.

## Operational Implications
- Clock skew between containers must be minimal; `REFRESH_TOKEN_REUSE_DETECTED` events must trigger security alerts.

## Consequences
Frontend API client must store access tokens strictly in memory and implement a single-flight 401 refresh interceptor.
