# Migrations, Seeding & Backup/Restore Strategy

## 1. Schema Migration Strategy

### Tooling & Tracking
- **Runner**: `migrate-mongo` (TypeScript-compatible) storing applied migration metadata in the `schema_migrations` collection (`fileName`, `appliedAt`, `checksum`).
- **Execution Gate**: Migrations run as an explicit init step or CI/CD pre-deployment job **before** new backend replicas receive traffic.

### Zero-Downtime Expand-and-Contract Pattern
1. **Expand**: Add new optional fields or new indexes (`background: true` / rolling index build) without removing or renaming existing fields.
2. **Backfill**: Run idempotent batched cursor updates (`bulkWrite` in batches of `500`) to populate new fields.
3. **Dual-Read / Dual-Write**: Application code supports both old and new shapes during rollout.
4. **Contract**: Once all replicas run the new code, remove deprecated fields via `$unset` in a subsequent migration.

### Password Hash Migration (Argon2id)
- `Users.passwordHash` stores standard PHC-formatted Argon2id strings (`$argon2id$v=19$m=65536,t=3,p=4$...`).
- When Argon2id parameters (`memoryCost`, `timeCost`, `parallelism`) are upgraded, existing hashes are verified with their embedded parameters and transparently re-hashed on next successful login (`lazy re-hashing`).

---

## 2. Idempotent Seed-Data Strategy

All seed scripts use **natural-key upserts** (`updateOne({ <naturalKey> }, { $setOnInsert: ... }, { upsert: true })` or deterministic `updateOne` for reference catalog data) so running `npm run seed` multiple times never creates duplicate records or overwrites user-modified demo state unexpectedly.

### 2.1 Mandatory 10 Service Categories (`ServiceCategories`)

| Order | Code | Slug | Name |
| :--- | :--- | :--- | :--- |
| 1 | `GENERAL_NURSING` | `general-nursing` | General Nursing |
| 2 | `ELDERLY_CARE` | `elderly-care` | Elderly Care |
| 3 | `POST_OPERATIVE_CARE` | `post-operative-care` | Post-operative Care |
| 4 | `WOUND_DRESSING` | `wound-dressing` | Wound Dressing |
| 5 | `INJECTION_MEDICATION` | `injection-medication-assistance` | Injection and Medication Assistance |
| 6 | `MOTHER_BABY_CARE` | `mother-and-baby-care` | Mother and Baby Care |
| 7 | `PALLIATIVE_CARE` | `palliative-care` | Palliative Care |
| 8 | `REHABILITATION_ASSISTANCE` | `rehabilitation-assistance` | Rehabilitation Assistance |
| 9 | `LONG_TERM_CARE` | `long-term-patient-care` | Long-term Patient Care |
| 10 | `CRITICAL_PATIENT_CARE` | `critical-patient-care` | Critical Patient Care |

### 2.2 Seeded Services (`Services`)
Each category seeds 1–2 canonical services defining:
- `code`, `slug`, `name`, `description`
- `requiredQualifications` (e.g., `["GNM", "BSC_NURSING"]`; `CRITICAL_PATIENT_CARE` requires `["BSC_NURSING", "ICU_CERTIFIED"]`)
- `eligibleProviderTypes` (`["INDEPENDENT_NURSE", "AGENCY"]`)
- `defaultDurationMinutes` (e.g., `45` for injections, `60` for wound dressing, `480` for 8-hour shift)
- `pricingModel` (`FIXED_VISIT`, `HOURLY`, `DAILY_SHIFT`, `MONTHLY_PACKAGE`)
- `basePricePaise` (e.g., `49900` = ₹499 for injection visit; `250000` = ₹2,500 for 8-hour critical care shift)
- `requiredPatientInfo`, `restrictions` (`"NOT_FOR_ACUTE_EMERGENCY"`), and `professionalScope`.

### 2.3 Demo Environment Seed Dataset (`NODE_ENV !== "production"`)
- **Users & Identities**:
  - 1 Super Admin (`admin@carebridge.demo`), 1 Platform Admin (`ops@carebridge.demo`)
  - 2 Patients (`patient1@carebridge.demo`, `patient2@carebridge.demo`) with `PatientProfiles`, `FamilyMembers`, and `Addresses` (Bengaluru & Mumbai GeoJSON coordinates)
  - 3 Independent Nurses (2 `VERIFIED`, 1 `PENDING_REVIEW` for admin verification demo) with `Nurses` and `Availability` slots
  - 2 Agencies (1 `VERIFIED`, 1 `PENDING_REVIEW`) with `Agencies`, `AgencyStaff`, and 2 Agency-Affiliated `Nurses`
- **Bookings & Financials**:
  - Sample bookings across `PENDING`, `CONFIRMED`, `IN_PROGRESS`, `COMPLETED` (with `Reviews`, `Payments`, `Transactions`)
- **PlatformSettings**:
  - `DEFAULT_COMMISSION_BPS` (`1500`), `CANCELLATION_POLICY`, `EMERGENCY_DISCLAIMER` ("This platform does not replace emergency medical services. Call 112/108 in emergencies.").

---

## 3. Backup & Restore Strategy

### 3.1 Topology & Targets
- **Replica Set**: MongoDB runs as a Replica Set (`rs0`) to support ACID transactions and oplog-based consistent backups.
- **RPO (Recovery Point Objective)**: `<= 24 hours` (daily automated snapshots; `<= 1 hour` in production with continuous oplog archiving).
- **RTO (Recovery Time Objective)**: `<= 2 hours` for full database restore.

### 3.2 Backup Execution
- **Automated Daily Snapshots**: Cron/worker runs `mongodump --oplog --gzip --archive=...` against a secondary replica (or primary in single-node dev RS).
- **Off-site Encrypted Storage**: Archives are encrypted (AES-256) and uploaded to a dedicated private **RustFS** bucket (`db-backups`) with restricted service-only credentials.
- **Retention Schedule**:
  - Daily backups: **14 days**
  - Weekly backups: **8 weeks**
  - Monthly backups: **12 months**

### 3.3 Restore & Verification Drill
1. Provision clean target MongoDB instance/replica set.
2. Download and verify SHA-256 checksum of backup archive from RustFS `db-backups`.
3. Run `mongorestore --oplogReplay --gzip --archive=... --drop` (in staging/DR).
4. Verify collection counts, index integrity (`db.collection.getIndexes()`), and `AuditEvents` hash chain continuity.
5. **Quarterly Restore Drill**: Mandatory quarterly test restore into an isolated staging environment, documented in `docs/operations/backup-restore.md`.
