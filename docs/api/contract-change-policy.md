# API Contract Change-Management Policy

`docs/api/openapi.yaml` (OpenAPI 3.1.0) is the **Single Source of Truth** for all communication between the frontend (`apps/web`), backend (`apps/api`), and external consumers.

---

## 1. Contract-First Workflow

No frontend or backend feature may add, remove, or alter an HTTP endpoint or payload without first updating the OpenAPI contract.

1. **Propose**: Author or update the endpoint/schema in `docs/api/openapi.yaml` and update `docs/api/endpoint-catalog.md` if routes, permissions, or rate limits change.
2. **Validate**: Run OpenAPI linting and schema validation locally (`npm run contract:lint`).
3. **Review & Approve**: Contract changes require review from both a backend lead and a frontend lead (or the Principal Architect).
4. **Generate & Sync**: Run `npm run contract:generate` to regenerate TypeScript types, API client hooks, and Zod schemas.
5. **Implement**: Backend implements route handlers conforming to the updated Zod/OpenAPI schemas; frontend consumes the generated TypeScript types/client.
6. **Verify**: Run contract tests (`npm run test:contract`) to verify live Express responses match `openapi.yaml`.

---

## 2. OpenAPI -> TypeScript & Zod Synchronization Strategy

To eliminate manual duplication between `openapi.yaml`, frontend TypeScript types, and backend Zod runtime validators:

| Layer | Tooling / Mechanism | Source |
| :--- | :--- | :--- |
| **Authoritative Contract** | OpenAPI 3.1.0 YAML (`docs/api/openapi.yaml`) | Hand-authored & reviewed |
| **Shared TypeScript Types** | `openapi-typescript` -> `packages/contracts/src/generated/api-types.ts` | Generated from `openapi.yaml` |
| **Frontend API Client** | `openapi-fetch` typed with `paths` from `api-types.ts` | Generated / typed from `openapi.yaml` |
| **Backend Request/Response Validation** | Zod schemas in `packages/contracts/src/zod/` + `zod-to-openapi` / contract test assertions | Verified against `openapi.yaml` in CI |

### Rules
- **Never edit generated files manually** (`packages/contracts/src/generated/*`).
- All backend Express routes must validate `params`, `query`, and `body` using shared schemas from `packages/contracts`.
- Any discrepancy between runtime Zod validation and `openapi.yaml` is treated as a **build-breaking bug**.

---

## 3. CI Drift Detection

The CI pipeline runs the following automated checks on every Pull Request:

1. **OpenAPI Lint & Validation** (`redocly lint docs/api/openapi.yaml` or `@apidevtools/swagger-parser`):
   - Verifies valid OpenAPI 3.1.0 syntax, zero broken `$ref` pointers, presence of `operationId`, `security`, `x-required-permissions`, and RFC 9457 error responses on every operation.
2. **Generated Artifact Freshness Check**:
   - Runs `npm run contract:generate` and executes `git diff --exit-code packages/contracts/src/generated/`.
   - Fails the build if a developer modified `openapi.yaml` without committing regenerated TypeScript types.
3. **Breaking-Change Detection** (`oasdiff breaking`):
   - Compares PR `openapi.yaml` against `main` branch `openapi.yaml`.
   - Blocks accidental breaking changes on `/api/v1` (removed endpoints, removed fields, narrowed types, new required fields) unless explicitly approved with a major version bump (`/api/v2`).
4. **Runtime Contract Test Suite**:
   - Executes Supertest requests against the Express app and validates every response status and JSON body against the OpenAPI 3.1.0 schema.

---

## 4. Emergency Hotfix Exception

If a production security fix requires an immediate payload restriction:
1. Update `docs/api/openapi.yaml` in the same PR as the backend fix.
2. Document the change in `CHANGELOG.md` and notify frontend owners immediately.
3. Regenerate `packages/contracts` in the same commit.
