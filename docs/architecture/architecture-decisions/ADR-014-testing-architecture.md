# ADR-014: Testing Architecture

- **ADR Identifier**: ADR-014
- **Title**: Layered Automated Testing Strategy (Unit, Integration, Contract, Security, E2E)
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Parallel development and healthcare/financial correctness require automated proof that endpoints match OpenAPI 3.1, RBAC/ownership cannot be bypassed, Redis/RustFS behave under failure, and end-to-end investor workflows work in Docker.

## Decision
Adopt a five-layer testing architecture:
1. **Unit Tests** (Vitest / Jest): Domain state machines, Argon2id/token helpers, Zod schemas, RBAC guards.
2. **Contract Tests**: Automated validation of Express responses against `docs/api/openapi.yaml` (e.g., `openapi-response-validator` / Schemathesis).
3. **Integration Tests**: Supertest against real/containerized MongoDB, Redis, and RustFS (covering cache hit/miss/outage, presigned URLs, auth rotation/reuse detection).
4. **Security Tests**: BOLA/IDOR, RBAC bypass, rate-limit, CORS/CSRF, and file-signature rejection tests.
5. **End-to-End & Docker Acceptance Tests** (Playwright): Full browser flows against the running Docker Compose stack.

## Alternatives Considered
1. **Mocked Unit Tests Only**: Fails to catch real MongoDB/Redis/RustFS integration bugs and contract drift.
2. **Manual QA Only**: Unrepeatable and violates automated evidence requirements.

## Advantages
- High confidence in contract compliance, security boundaries, and infrastructure resilience.

## Disadvantages
- Integration and E2E suites require containerized test dependencies and longer CI runtime.

## Security Implications
- Dedicated security test suite verifies authorization, token reuse detection, and malicious upload rejection on every release.

## Operational Implications
- Test evidence and endpoint coverage are tracked in `docs/testing/endpoint-test-matrix.md`.

## Consequences
No endpoint may be marked complete without automated test evidence; mock data may never be presented as proof of real integration.
