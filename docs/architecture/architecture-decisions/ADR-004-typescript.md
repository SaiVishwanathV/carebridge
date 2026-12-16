# ADR-004: Strict TypeScript Across Frontend and Backend

- **ADR Identifier**: ADR-004
- **Title**: Mandate Strict TypeScript for Frontend and Backend
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Healthcare booking workflows, RBAC permissions, payment states, and OpenAPI DTOs are error-prone when implemented in dynamically typed JavaScript.

## Decision
Mandate **TypeScript** with `"strict": true` (including `noImplicitAny`, `strictNullChecks`, and `noUncheckedIndexedAccess` where practical) across both `frontend/` and `backend/`.

## Alternatives Considered
1. **Plain JavaScript + JSDoc**: Lower compile overhead but weaker compile-time guarantees during refactoring.
2. **TypeScript on Backend Only**: Leaves frontend API consumption vulnerable to DTO drift.

## Advantages
- Compile-time verification of domain state machines, RBAC permission enums, and OpenAPI-derived DTO types.
- Improved IDE refactoring and self-documenting service interfaces.

## Disadvantages
- Requires a build/transpile step (`tsc` / `vite`) in Dockerfiles and CI.
- Slightly higher initial setup for Mongoose and Express type definitions.

## Security Implications
- Reduces type-confusion bugs and enforces explicit handling of nullable/optional fields (e.g., unauthenticated actor contexts).

## Operational Implications
- Multi-stage Dockerfiles compile TypeScript in a `builder` stage so runtime containers ship only compiled JS.

## Consequences
`tsconfig.json` in both `frontend/` and `backend/` must enforce strict mode; `any` is disallowed except with documented justification.
