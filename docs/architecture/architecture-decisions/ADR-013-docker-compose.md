# ADR-013: Docker Compose Containerization Strategy

- **ADR Identifier**: ADR-013
- **Title**: Standardize Local and Production-Like Environments on Docker Compose
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Developers and evaluators must be able to run the full stack (Frontend, Backend, MongoDB, Redis, RustFS, Nginx, Grafana, Loki, Alloy) reproducibly without manually installing databases or object storage locally.

## Decision
Provide a unified `compose.yaml` with `compose.dev.yaml` and `compose.prod.yaml` overrides. Enforce pinned image versions, multi-stage builds, non-root application containers, `.dockerignore` files, healthchecks (`depends_on: condition: service_healthy`), persistent volumes, graceful `SIGTERM` shutdown, and service-name networking (`mongodb`, `redis`, `rustfs`). Never expose internal DB/Redis/RustFS ports in production-like mode.

## Alternatives Considered
1. **Local Host Installations + Scripts**: Prone to "works on my machine" version drift across OSes.
2. **Kubernetes / Helm from Day 1**: Over-engineered for an MVP modular monolith and slows local onboarding.

## Advantages
- Single-command reproducible startup (`docker compose up --build`).
- Mirrors production-like reverse proxy (`nginx`) and network isolation locally.

## Disadvantages
- Higher local RAM/CPU usage when running the full observability + data stack simultaneously.

## Security Implications
- Isolates data stores on an internal Docker network and prevents accidental secret baking via `.dockerignore` and `.env.example`.

## Operational Implications
- Requires documented Docker acceptance tests and backup/restore runbooks for named volumes.

## Consequences
All backend service URLs must use Docker service names via environment variables; `localhost` references between containers are forbidden.
