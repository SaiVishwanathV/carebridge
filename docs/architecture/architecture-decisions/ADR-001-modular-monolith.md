# ADR-001: Modular Monolith Backend Architecture

- **ADR Identifier**: ADR-001
- **Title**: Adopt Modular Monolith Architecture for Backend Services
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
The Home Healthcare Nurse Marketplace spans 14 interconnected domains (authentication, patients, independent nurses, agencies, marketplace, service catalog, bookings, payments, reviews, notifications, admin, storage, cache, and audit). We need strong module boundaries for parallel development without premature distributed-systems complexity.

## Decision
Implement the backend as a single **Modular Monolith** in Node.js LTS, TypeScript, and Express.js. Each domain resides in `backend/src/modules/<module>` with encapsulated controllers, services, repositories/models, and validation schemas, communicating via typed in-process service interfaces.

## Alternatives Considered
1. **Microservices from Day 1**: Separate deployable services per domain (Auth, Booking, Payment, etc.).
2. **Unstructured Monolith / MVC**: Shared global models and cross-module direct Mongoose queries.

## Advantages
- Zero network latency or distributed transaction overhead between tightly coupled domains (e.g., booking acceptance + payment + audit).
- Simple local development, debugging, and single-container deployment.
- Clear module boundaries support parallel subagent/team development.

## Disadvantages
- Independent horizontal scaling of individual modules is not possible without future extraction.
- Discipline is required (enforced via lint/import boundaries) to prevent cross-module database coupling.

## Security Implications
- Single security perimeter simplifies uniform enforcement of authentication, RBAC, rate limiting, and redaction middleware.
- Internal service calls do not traverse untrusted networks, reducing east-west spoofing surfaces.

## Operational Implications
- One backend Docker container (`backend`) to build, monitor, and scale replicas behind `nginx`.
- Simpler log/trace correlation within a single process.

## Consequences
All backend features must live inside domain modules under `backend/src/modules/` and access other modules' data only through exported service interfaces, never by importing another module's Mongoose models directly.
