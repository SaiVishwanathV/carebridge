# Object Storage Architecture (RustFS) — Home Healthcare Nurse Marketplace

## 1. Core Principles

1. **RustFS Is Mandatory**: All binary objects (documents, certificates, profile photos, invoices, audit archives) are stored in RustFS, never as binary blobs in MongoDB.
2. **S3-Compatible Abstraction**: Business modules interact exclusively with an `ObjectStorageService` interface backed by an S3-compatible client (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`) configured for RustFS (`forcePathStyle: true`).
3. **Private Buckets by Default**: All buckets are private. No public-read bucket policies are used; access is mediated by backend authorization and short-lived presigned URLs.
4. **Version Verification**: Specific RustFS S3 features (e.g., bucket lifecycle rules, server-side encryption flags, object lock) must be verified against the pinned RustFS image's official documentation before enabling in production-like environments.

---

## 2. Bucket & Object Naming Strategy

### 2.1 Buckets
| Bucket Name | Purpose | Visibility |
| :--- | :--- | :--- |
| `hc-documents-private` | Nurse IDs, licenses, agency registration docs, patient attachments, booking docs | Private |
| `hc-media-private` | Nurse/patient/agency profile photographs (served via short-lived presigned GET or authorized proxy) | Private |
| `hc-invoices-exports` | Generated PDF invoices, authorized CSV/JSON report exports | Private |
| `hc-audit-archives` | Periodic archived `AuditEvent` batches and signed checkpoints | Private |

### 2.2 Object Key Convention
```text
{env}/{category}/{ownerType}/{ownerId}/{uuidv7}.{sanitizedExt}
```
- Example: `prod/nurse-license/nurse/65f1a2b3c4d5e6f7a8b9c0d1/0193c8a1-7b2e-7000-8000-1a2b3c4d5e6f.pdf`
- **Never** use user-supplied filenames in object keys (prevents path traversal, encoding tricks, and collisions). Original filename is sanitized and stored only as display metadata in MongoDB.

---

## 3. MongoDB Metadata + RustFS Binary Split

| Layer | Responsibility |
| :--- | :--- |
| **MongoDB (`FileObject`)** | `fileId`, `ownerUserId`, `organizationId`, `category`, `bucket`, `objectKey`, `originalFilename`, `declaredMimeType`, `verifiedMimeType`, `sizeBytes`, `sha256`, `scanStatus` (`PENDING`, `CLEAN`, `QUARANTINED`), `status` (`PENDING_UPLOAD`, `ACTIVE`, `DELETED`), `retentionUntil`, `createdAt` |
| **RustFS** | Raw encrypted-in-transit binary object bytes |

---

## 4. Presigned URL Upload & Download Workflow

```mermaid
sequenceDiagram
    participant C as Frontend SPA
    participant B as Backend API
    participant M as MongoDB (FileObject)
    participant S as RustFS (S3)

    Note over C,S: Upload Flow
    C->>B: POST /api/v1/files/upload-intent { category, filename, mimeType, sizeBytes }
    B->>B: Check RBAC, category allowlist, size & extension rules
    B->>M: Create FileObject (status: PENDING_UPLOAD)
    B->>S: Generate Presigned PUT URL (TTL: 5 min, Content-Length & Content-Type signed)
    B-->>C: 201 { fileId, uploadUrl, expiresAt }
    C->>S: PUT uploadUrl (binary payload)
    C->>B: POST /api/v1/files/{fileId}/confirm
    B->>S: HeadObject + read header bytes (magic-byte signature check)
    B->>B: Run MalwareScanner hook
    B->>M: Update status -> ACTIVE, verifiedMimeType, sha256
    B->>M: Emit AuditEvent (DOCUMENT_UPLOADED)
    B-->>C: 200 { fileMetadata }

    Note over C,S: Download Flow
    C->>B: GET /api/v1/files/{fileId}/download-url
    B->>M: Fetch FileObject & verify ownership / org / admin permission
    B->>S: Generate Presigned GET URL (TTL: 2 min, Content-Disposition: attachment)
    B->>M: Emit AuditEvent (DOCUMENT_ACCESSED)
    B-->>C: 200 { downloadUrl, expiresAt }
    C->>S: GET downloadUrl
```

---

## 5. File Security Controls

1. **Allowlists**:
   - **Documents**: `.pdf`, `.jpg`, `.jpeg`, `.png` (`application/pdf`, `image/jpeg`, `image/png`); max **10 MB**.
   - **Profile Photos**: `.jpg`, `.jpeg`, `.png`, `.webp`; max **5 MB**.
2. **Magic-Byte Signature Validation**: On upload confirmation, backend reads the leading bytes from RustFS (via `GetObject` byte range `0-64`) and verifies the file signature matches the declared MIME type (e.g., `%PDF-`, JPEG `FF D8 FF`, PNG `89 50 4E 47`). Mismatches are rejected, deleted from RustFS, and logged.
3. **Path Traversal & XSS Protection**:
   - Object keys are server-generated UUIDv7 strings.
   - Downloads set `ResponseContentDisposition: attachment` and `X-Content-Type-Options: nosniff` so browsers never execute uploaded SVGs/HTML inline.
4. **Malware Scanning Extension Point**:
   - `MalwareScanner` interface (`scanObject(bucket, key): Promise<ScanResult>`).
   - Default implementation supports ClamAV TCP/daemon integration when enabled and a documented quarantine workflow (`scanStatus: QUARANTINED` blocks download URLs).
5. **Credential Isolation**: RustFS access keys exist only in backend environment variables—never in frontend bundles.

---

## 6. Retention, Deletion, Backup & Restore

- **Soft Delete -> Purge**: Deleting a file marks `FileObject.status = DELETED` immediately (blocking downloads) and schedules asynchronous object removal from RustFS (respecting legal/healthcare retention holds on verified nurse licenses and audit archives).
- **Backup**: Periodic `mc mirror` / S3 sync of RustFS data volumes to encrypted off-site/backup storage, paired with synchronized MongoDB `FileObject` snapshots.
- **Restore**: Restore RustFS bucket data first, then restore MongoDB metadata, and run a reconciliation script to verify `HeadObject` existence for all `ACTIVE` `FileObject` records.
