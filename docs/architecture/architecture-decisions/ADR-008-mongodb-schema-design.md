# ADR-008: MongoDB Schema Design Strategy

- **ADR Identifier**: ADR-008
- **Title**: Hybrid Normalized-and-Embedded MongoDB Schema Design via Mongoose
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
MongoDB is the mandatory system of record. Healthcare marketplace entities have both unbounded/shared relationships (users, bookings, payments, audit events) and bounded sub-documents (address snapshots, booking status history, line items).

## Decision
Use a **hybrid schema design** with Mongoose strict schemas (`strict: "throw"` or strict validation):
- **Reference** top-level, independently queried, or unbounded entities (`User`, `ExternalIdentity`, `Session`, `PatientProfile`, `NurseProfile`, `Agency`, `Booking`, `Payment`, `Review`, `FileObject`, `AuditEvent`).
- **Embed** bounded, owned sub-documents and point-in-time snapshots (e.g., booking address snapshot, service price snapshot at booking time, verification checklist items).
- Enforce optimistic concurrency (`version` field) on mutable transactional documents (`Booking`, `Payment`, `NurseProfile`).

## Alternatives Considered
1. **Heavy Embedding Everything**: Causes 16 MB BSON document growth issues and complicates cross-entity queries (e.g., nurse schedule across bookings).
2. **Pure Relational Normalization**: Excessive `$lookup` joins across every read path.

## Advantages
- Preserves historical accuracy (e.g., booking retains the service price and address at booking time even if catalog prices change later).
- Avoids unbounded array growth in parent documents.

## Disadvantages
- Requires careful index design and occasional multi-document transactions (MongoDB replica set) or compensating workflows for cross-collection updates.

## Security Implications
- Sensitive fields (password hashes, medical notes) are isolated in dedicated collections/fields with explicit projection exclusions (`select: false`).

## Operational Implications
- Schema changes require documented migration scripts (`docs/database/migrations.md`) and index builds.

## Consequences
All collections, relationships, indexes, and validation rules must be documented in `docs/database/` before Phase 4 implementation.
