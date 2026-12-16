# ADR-002: API-First Development Methodology

- **ADR Identifier**: ADR-002
- **Title**: Adopt Contract-First (API-First) Development
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Frontend, backend, and QA/testing streams are developed in parallel. Without a locked API contract before coding, frontend and backend teams drift on field names, error shapes, pagination, and auth requirements.

## Decision
Enforce **API-First Development**: all REST endpoints, request/response payloads, error contracts, pagination, idempotency headers, and auth requirements must be defined and approved in `docs/api/openapi.yaml` before frontend or backend implementation begins.

## Alternatives Considered
1. **Code-First (Generate OpenAPI from Express/Decorators)**: Causes frontend to wait on backend implementation and risks accidental breaking changes.
2. **Ad-hoc / Informal JSON Docs**: High risk of drift and undocumented edge cases.

## Advantages
- Enables true parallel development of frontend clients, backend handlers, and contract tests.
- Guarantees consistent error envelopes, pagination, and validation rules across all 14 modules.

## Disadvantages
- Requires upfront design effort in Phase 2 before feature coding.
- Contract changes require formal review rather than quick ad-hoc edits.

## Security Implications
- Forces explicit documentation of authentication, required permissions, rate limits, and strict schema validation (`additionalProperties: false`) per endpoint.

## Operational Implications
- CI pipelines validate both backend responses and frontend API clients against the shared OpenAPI contract.

## Consequences
No subagent or developer may invent undocumented endpoints or silently alter response shapes; any contract change must follow `docs/api/contract-change-policy.md`.
