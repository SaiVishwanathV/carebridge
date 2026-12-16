# ADR-003: OpenAPI 3.1 as Single Source of Truth

- **ADR Identifier**: ADR-003
- **Title**: Standardize on OpenAPI 3.1 Specification
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Following ADR-002, we need a machine-readable, industry-standard specification format capable of expressing modern JSON Schema constraints, webhooks, security schemes, and examples for TypeScript codegen and automated contract testing.

## Decision
Use **OpenAPI 3.1** (`docs/api/openapi.yaml`) as the single source of truth for all HTTP APIs, leveraging full JSON Schema 2020-12 compatibility.

## Alternatives Considered
1. **OpenAPI 3.0.x**: Slightly older tooling support, lacks full JSON Schema 2020-12 alignment (e.g., `type: ["string", "null"]`).
2. **GraphQL / tRPC**: tRPC couples frontend/backend TypeScript tightly without standard REST/webhook/external-integrator ergonomics; GraphQL adds unnecessary resolver complexity.

## Advantages
- Full JSON Schema 2020-12 alignment for strict request/response validation.
- Rich ecosystem for TypeScript type generation, Swagger/Redoc docs, and automated contract testing.

## Disadvantages
- Some legacy OpenAPI 3.0 validators require 3.1-compatible tooling (e.g., Redocly CLI, Ajv 2020-12).

## Security Implications
- Enables automated schema-based request validation and prevents mass-assignment by rejecting undeclared properties.

## Operational Implications
- `docs/api/openapi.yaml` is linted in CI; breaking changes are flagged automatically.

## Consequences
All REST endpoints must have a unique `operationId`, explicit security/permission metadata, error responses, and schema examples in `docs/api/openapi.yaml`.
