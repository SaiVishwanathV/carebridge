# ADR-010: RustFS Object Storage Architecture

- **ADR Identifier**: ADR-010
- **Title**: Use RustFS via S3-Compatible Abstraction with Private Buckets and Presigned URLs
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
The platform handles nurse identity documents, professional licenses, agency documents, profile photos, patient attachments, invoices, and audit archives. Storing binaries in MongoDB degrades database performance and violates architectural rules.

## Decision
Use **RustFS** in Docker as the mandatory object-storage layer, accessed exclusively through a backend `ObjectStorageService` interface using an S3-compatible client (`@aws-sdk/client-s3`). Store file metadata in MongoDB `FileObject` and binaries in **private-by-default** RustFS buckets using server-generated UUIDv7 keys. Serve uploads and downloads via short-lived **presigned URLs** after backend authorization, magic-byte signature validation, and a `MalwareScanner` extension hook.

## Alternatives Considered
1. **MongoDB GridFS**: Bloats MongoDB storage, backups, and memory working set.
2. **Local Container Filesystem**: Not portable, lacks S3 semantics, and complicates multi-replica scaling.

## Advantages
- Offloads binary streaming directly between client and RustFS via presigned URLs.
- Keeps business modules decoupled from RustFS specifics via `ObjectStorageService`.

## Disadvantages
- Requires two-step upload flow (`upload-intent` -> direct PUT -> `confirm`) and reconciliation of abandoned `PENDING_UPLOAD` records.

## Security Implications
- Prevents path traversal, MIME spoofing, and unauthorized direct object access; never exposes RustFS credentials to the frontend.

## Operational Implications
- Requires verifying exact S3-compatible feature support against the pinned RustFS version and backing up RustFS volumes alongside MongoDB.

## Consequences
No module may store binary files in MongoDB or configure public-read buckets on RustFS.
