# ADR-006: Provider-Agnostic OAuth / OIDC Abstraction

- **ADR Identifier**: ADR-006
- **Title**: Decouple External Identity Providers Behind an IdentityProvider Abstraction
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
The platform must support Google Sign-In, Apple Sign In, and future OIDC-compatible identity providers without coupling `User` records to any single provider or allowing unsafe automatic email-based account merging.

## Decision
Define an `IdentityProvider` interface implemented by `GoogleProvider`, `AppleProvider`, and a generic `OIDCProvider` adapter. Store external identities in a separate `ExternalIdentity` collection keyed by `(provider, providerSubjectId)`. Enforce Authorization Code Flow + PKCE (`S256`), single-use Redis `state`, `nonce`, strict `redirect_uri` allowlisting, and explicit verified account linking (never auto-linking by email alone).

## Alternatives Considered
1. **Passport.js Strategies Coupled to User Model**: Often leads to provider-specific fields polluting `User` and fragile callback logic.
2. **Managed Auth SaaS (Auth0 / Cognito)**: Introduces external vendor lock-in and additional cost/latency outside the self-contained Docker Compose stack.

## Advantages
- Cleanly handles Apple's `form_post` callback, private relay emails, and first-consent-only name delivery.
- Adding a new enterprise OIDC provider requires only configuration/adapter registration.

## Disadvantages
- Team owns OIDC JWKS caching, state/nonce validation, and Apple `client_secret` JWT signing.

## Security Implications
- Prevents account takeover via unverified email matching and protects against OAuth CSRF/code-interception attacks via PKCE + `state` + `nonce`.

## Operational Implications
- Requires valid `GOOGLE_CLIENT_ID/SECRET` and `APPLE_*` keys in `.env` (or test-mode OIDC mock in isolated CI tests).

## Consequences
No business module may inspect Google/Apple token payloads directly; all external auth flows through `AuthenticationService` and `AccountLinkingService`.
