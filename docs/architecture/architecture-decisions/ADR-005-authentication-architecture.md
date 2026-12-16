# ADR-005: Authentication Architecture (Argon2id + Multi-Method)

- **ADR Identifier**: ADR-005
- **Title**: Multi-Method Authentication with Argon2id and Defense-in-Depth
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
The marketplace serves patients, caregivers, nurses, and administrators requiring both traditional username/password login and frictionless social sign-in (Google, Apple), while protecting sensitive healthcare and financial data.

## Decision
Support Username/Email + Password, Google Sign-In, Apple Sign In, and extensible OIDC providers. Hash passwords using **Argon2id** (`m=65536` KiB, `t=3`, `p=1`, 16-byte salt, 32-byte hash) with transparent rehash-on-login migration. Enforce email verification, Redis-backed login throttling, account enumeration prevention, and security-event auditing.

## Alternatives Considered
1. **bcrypt**: Industry-standard but lacks memory-hardness tunability against modern GPU/ASIC attacks compared to Argon2id.
2. **Passwordless-only (Magic Links / OTP)**: Adds email/SMS delivery latency and friction for frequent nurse/admin logins.

## Advantages
- Argon2id provides state-of-the-art resistance to offline cracking.
- Supports both local credentials and federated OIDC in one unified `AuthenticationService`.

## Disadvantages
- Argon2id requires ~64 MiB RAM per concurrent hash verification, requiring concurrency awareness under burst logins.
- Native `argon2` bindings require matching build tools in the Docker `builder` stage.

## Security Implications
- Eliminates plaintext password storage and mitigates brute-force, credential stuffing, and account enumeration attacks.

## Operational Implications
- Login latency (~150–250 ms for Argon2id) and failed-login spikes must be monitored via operational dashboards.

## Consequences
`PasswordService` must encapsulate Argon2id hashing and `needsRehash` migration; no module may hash or compare passwords directly.
