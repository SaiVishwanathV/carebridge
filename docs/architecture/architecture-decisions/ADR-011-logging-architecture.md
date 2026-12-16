# ADR-011: Operational Logging Architecture

- **ADR Identifier**: ADR-011
- **Title**: Structured Pino JSON Logging with OpenTelemetry, Grafana Alloy, Loki, and Grafana
- **Status**: Accepted
- **Date**: 2026-12-16

## Context
Operations teams need real-time visibility into request throughput, API latency, error rates, auth failures, and MongoDB/Redis/RustFS health without exposing PII, PHI, or secrets, and without conflating operational logs with business audit records.

## Decision
Use **Pino** for structured JSON logging to `stdout`, instrumented with **OpenTelemetry** (`traceId`, `spanId`) and `X-Request-Id` correlation IDs. Collect logs and metrics via **Grafana Alloy**, store logs in **Loki**, and visualize them in **Grafana**—kept strictly separate from the Business Audit Dashboard. Enforce mandatory Pino `redact` rules for secrets, tokens, headers, and medical notes.

## Alternatives Considered
1. **ELK Stack (Elasticsearch + Logstash + Kibana)**: Significantly heavier RAM/CPU footprint in local Docker Compose.
2. **Console Logs / File Logs Only**: Unsearchable across container restarts and lacks dashboards/alerting.

## Advantages
- Lightweight, Docker-friendly observability stack (Alloy + Loki + Grafana).
- High-throughput non-blocking JSON logging with Pino.

## Disadvantages
- Loki queries rely on indexed labels (`service`, `level`, `module`) rather than full-text indexing of arbitrary JSON fields.

## Security Implications
- Prevents credential and PHI leakage into log aggregation pipelines via centralized Pino redaction.

## Operational Implications
- Requires Loki/Grafana persistent volumes and provisioned dashboard JSONs in `infra/grafana/`.

## Consequences
`console.log` is prohibited in backend production code; all logging must use the shared Pino logger with correlation context.
