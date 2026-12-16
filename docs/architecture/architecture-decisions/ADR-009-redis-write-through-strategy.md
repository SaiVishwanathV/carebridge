# ADR-009: Redis Write-Through Caching Strategy

- **ADR Identifier**: ADR-009
- **Title**: Mandatory Redis Write-Through Caching with MongoDB Outbox Reconciliation
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Marketplace discovery, service categories, and provider profile summaries experience high read traffic, while MongoDB must remain the authoritative system of record and sensitive PHI/auth secrets must never be cached.

## Decision
Implement **Redis write-through caching** for approved public/non-sensitive projections (`catalog:categories`, `nurse:summary`, `agency:summary`, `config`, `availability:summary`) and short-TTL cache-aside for parameterized search results. Mutations validate input, persist to MongoDB first, and then update Redis with versioned keys and TTLs. Failed Redis syncs are recorded in a MongoDB `CacheSyncOutbox` collection for background retry. We explicitly do **not** claim atomic 2PC consistency between MongoDB and Redis.

## Alternatives Considered
1. **Cache-Aside Only**: Causes cold-cache misses and longer stale windows on provider profile updates.
2. **Redis as Primary Store**: Violates durability and system-of-record requirements.

## Advantages
- High read performance and low MongoDB load for marketplace browsing.
- Graceful degradation: Redis outages fall back to MongoDB without failing authoritative writes.

## Disadvantages
- Slight write-path complexity (outbox table + retry worker) and eventual consistency during Redis outages.

## Security Implications
- Strict exclusion of PHI, medical records, raw tokens, and private documents from Redis cache keys.

## Operational Implications
- Requires Redis `volatile-lru` eviction, `appendonly yes`, memory limits, and monitoring of `CacheSyncOutbox` queue depth.

## Consequences
All cache keys must follow `hc:v{ver}:{domain}:{entity}:{id}` with explicit TTLs; booking/payment state transitions always verify against MongoDB directly.
