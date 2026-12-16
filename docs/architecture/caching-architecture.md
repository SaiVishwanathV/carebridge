# Caching Architecture (Redis) — Home Healthcare Nurse Marketplace

## 1. Core Principles

1. **Redis Is Mandatory**: Redis serves as the application's caching layer and ephemeral coordination store.
2. **MongoDB Is the System of Record**: Redis must **never** be the sole authoritative store for business records.
3. **Write-Through Strategy**: Approved read-heavy, non-sensitive projections are updated in Redis upon authoritative MongoDB writes.
4. **Honest Consistency**: The system does **not** claim atomic 2-phase commit (2PC) between MongoDB and Redis. It provides **bounded eventual consistency** backed by a retryable outbox and TTLs.

---

## 2. Cached vs. Non-Cached Resources

| Resource | Cached? | Strategy | TTL | Rationale |
| :--- | :--- | :--- | :--- | :--- |
| Public Service Categories | Yes | Write-Through | `1 hour` | High read volume, low mutation rate |
| Public Nurse Profile Summaries | Yes | Write-Through | `15 min` | Marketplace cards & profile headers |
| Public Agency Profile Summaries | Yes | Write-Through | `15 min` | Marketplace discovery |
| Marketplace Search Results | Yes | Cache-Aside (short TTL) | `2 min` | Parameterized query results; invalidated on catalog/profile version bump |
| Non-Sensitive Platform Config | Yes | Write-Through | `30 min` | Feature flags, pagination defaults |
| Public Availability Summaries | Yes | Write-Through + Invalidation | `5 min` | Bounded freshness; booking creation always re-checks MongoDB |
| **Patient Medical Records / PHI** | **NO** | Never cached | N/A | Privacy/security boundary |
| **Auth Secrets / Raw Tokens** | **NO** | Never cached | N/A | Security boundary |
| **Private Verification Documents** | **NO** | Never cached | N/A | Served via short-lived presigned RustFS URLs after authz |

---

## 3. Key Conventions & Value Formats

- **Key Pattern**: `hc:v{schemaVersion}:{domain}:{entity}:{identifier}`
  - Examples:
    - `hc:v1:catalog:categories:all`
    - `hc:v1:nurse:summary:65f1a2b3c4d5e6f7a8b9c0d1`
    - `hc:v1:marketplace:search:ver:{catalogVersion}:{queryHash}`
- **Value Format**: JSON envelope:
  ```json
  {
    "v": 1,
    "updatedAt": "2026-12-16T19:00:00.000Z",
    "sourceVersion": 42,
    "data": { ... }
  }
  ```
- **Cache Versioning**: Bumping `hc:v1:marketplace:catalog_version` (integer counter) atomically invalidates parameterized search keys without expensive `KEYS` or `SCAN` deletes.

---

## 4. Write-Through Mutation Flow

```mermaid
sequenceDiagram
    participant API as Express Route/Service
    participant MDB as MongoDB (System of Record)
    participant Outbox as CacheSyncOutbox (MongoDB)
    participant Redis as Redis Cache

    API->>API: 1. Validate request & authorization
    API->>MDB: 2. Persist authoritative change (with version++)
    API->>Redis: 3. Write-through updated projection (with TTL)
    alt Redis Write Succeeds
        API-->>API: Return success
    else Redis Write Fails
        API->>Outbox: 4. Record failed sync job (entity, key, payload, retryCount)
        API-->>API: 5. Log warning/metric (do not fail authoritative write)
        Note over Outbox,Redis: Background worker retries with exponential backoff
    end
```

1. Validate request and enforce authorization.
2. Persist authoritative change in MongoDB (incrementing document `version`).
3. Update or invalidate the corresponding Redis key with its configured TTL.
4. If Redis fails or times out, write a `CacheSyncOutbox` record in MongoDB and emit a structured error metric; a background retry loop reconciles Redis once healthy.
5. **Booking/Payment Guard**: Authoritative state transitions (e.g., accepting a booking, checking slot conflicts) always read/lock against MongoDB directly—never relying solely on cached availability.

---

## 5. Strategy Comparison

| Aspect | Write-Through | Cache-Aside (Lazy) | Invalidation-Only |
| :--- | :--- | :--- | :--- |
| **Write Path** | App writes MongoDB, then immediately updates Redis | App writes MongoDB only | App writes MongoDB, deletes Redis key |
| **Read Path** | Almost always a cache hit with fresh projection | Miss triggers MongoDB read + Redis populate | Miss triggers MongoDB read + Redis populate |
| **Stale Window** | Minimal (only during Redis outage, bounded by outbox + TTL) | Until TTL expires or explicit delete | Minimal, but causes cold-start latency spike |
| **Used For** | Service categories, provider summaries, platform config | Parameterized search results (`2 min` TTL) | Availability version bumps / search epoch |

---

## 6. Redis Additional Responsibilities

| Use Case | Key Prefix | TTL | Eviction / Persistence Notes |
| :--- | :--- | :--- | :--- |
| **Rate Limiting** | `hc:rl:{scope}:{id}` | `1m–15m` | Sliding window / token bucket counters |
| **OAuth PKCE / State / Nonce** | `hc:auth:oidc:{state}` | `10m` | Single-use atomic `GETDEL` |
| **Email/OTP Challenges** | `hc:auth:challenge:{type}:{hash}` | `15m–24h` | Hashed token; attempt counter |
| **Session Revocation List** | `hc:auth:revoked:{sid}` | `15m` (matches access JWT TTL) | Fast revocation check for logged-out/suspended users |
| **Distributed Locks** | `hc:lock:{resource}:{id}` | `5s–30s` | Only where justified (e.g., outbox worker leader / slot contention); always paired with MongoDB optimistic concurrency (`version`) |

### Operational Configuration
- **Memory Limit**: Configured explicitly in Docker (`maxmemory 256mb` dev / sized per env).
- **Eviction Policy**: `volatile-lru` (evicts only keys with TTL set, protecting any persistent coordination keys if present, while all cache keys carry explicit TTLs).
- **Persistence**: `appendonly yes` (`appendfsync everysec`) for resilience across container restarts.
- **Outage Degradation**: Circuit breaker opens after consecutive Redis failures; reads fall back to MongoDB, rate limiters fail-closed on auth endpoints or fail-open with in-memory fallback on public reads (logged as `CRITICAL` alert).

---

## 7. Required Cache Test Coverage

Automated integration tests must verify:
- Cache hit & cache miss (fallback to MongoDB + populate).
- Write-through cache update on mutation.
- Cache invalidation / version bump.
- TTL expiry behavior.
- Redis outage simulation (MongoDB fallback + outbox recording).
- Stale data prevention via `sourceVersion` checks.
- Concurrent writes handling.
- Recovery and outbox reconciliation after Redis restart.
