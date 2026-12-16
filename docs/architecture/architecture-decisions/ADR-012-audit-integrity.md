# ADR-012: Business Audit System & Integrity Strategy

- **ADR Identifier**: ADR-012
- **Title**: Append-Only Application Audit Model with Hash-Chaining and Signed Checkpoints
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Healthcare marketplaces require a reliable, searchable audit trail for security-sensitive and business-critical actions (verifications, bookings, payments, document access, admin actions). However, standard MongoDB collections are not inherently immutable.

## Decision
Implement a dedicated `AuditEvent` collection in MongoDB with:
1. **Append-only application repository** (no `update`/`delete` methods).
2. **Restrictive DB permissions** (`insert` and `find` only for the app DB user on `auditevents`).
3. **SHA-256 hash-chaining** (`prevHash`, `entryHash`) across sequential events.
4. **Periodic signed integrity checkpoints** (`AuditCheckpoint`) and archival of sealed batches to RustFS (`hc-audit-archives`).

We explicitly document that a normal MongoDB collection is **not** inherently tamper-proof against a compromised DB root/host admin; hash-chaining and externalized checkpoints provide **tamper-evidence**.

## Alternatives Considered
1. **Unchained MongoDB Logs**: Easy to tamper with silently; no integrity verification.
2. **Dedicated WORM/Blockchain Ledger DB**: Unnecessary infrastructure complexity for MVP.

## Advantages
- Strong tamper-evidence and clear separation from operational logs.
- Searchable via dedicated Audit Dashboard with strict RBAC (`SECURITY_AUDIT_ADMIN`).

## Disadvantages
- Sequential hash-chaining requires serialized sequence generation (e.g., atomic counter / single-writer lock) or per-partition chains under high write concurrency.

## Security Implications
- Audit entries store minimal before/after metadata and never copy full medical records or raw identity documents.

## Operational Implications
- Requires periodic checkpoint verification jobs and monitoring for chain-break alerts.

## Consequences
All security-sensitive and business-critical mutations must emit an `AuditEvent` via `AuditService`; no code may claim MongoDB audit records are cryptographically immutable on their own.
